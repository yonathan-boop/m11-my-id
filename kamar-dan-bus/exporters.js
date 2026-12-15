(function (root) {
  "use strict";

  const BOOKLET_W = 396.85; // 14.00 cm in points
  const BOOKLET_H = 464.85; // 16.40 cm in points
  const PNG_W = 1654;       // 14.00 cm @ 300 DPI
  const PNG_H = 1937;       // 16.40 cm @ 300 DPI

  const encoder = new TextEncoder();

  function utf8Bytes(str) {
    return encoder.encode(String(str || ""));
  }

  function xmlEscape(val) {
    return String(val == null ? "" : val)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function cleanDisplayName(rawName) {
    return String(rawName || "")
      .trim()
      .replace(/^(?:Dra|Drs)\.\s+/i, "")
      .replace(/,?\s+(?:S\.\w+\.?|M\.\w+\.?|A\.Md\.?|SE|ST|SH)\b.*$/i, "")
      .replace(/\s+/g, " ")
      .replace(/^[\s,]+|[\s,]+$/g, "");
  }

  function formatMemberFull(p) {
    if (!p) return "";
    if (p.category === "Murid" && p.className) return `${p.name} (${p.className})`;
    if (p.category === "NCO") return `${p.name} (NCO)`;
    if (p.category === "CNCO") return `${p.name} (CNCO)`;
    return p.name;
  }

  function fitText(txt, ctx, maxW) {
    if (ctx.measureText(txt).width <= maxW) return txt;
    const ell = "…";
    let lo = 0;
    let hi = txt.length;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (ctx.measureText(txt.slice(0, mid) + ell).width <= maxW) lo = mid;
      else hi = mid - 1;
    }
    return txt.slice(0, lo) + ell;
  }

  function compactPersonName(p, ctx, maxW) {
    const raw = typeof p === "object" && p !== null ? p.name : String(p || "");
    const cleaned = cleanDisplayName(raw);
    if (ctx.measureText(cleaned).width <= maxW) return cleaned;
    const words = cleaned.split(" ").filter(Boolean);
    const minKeep = words.length && /^(?:pdt\.|gr\.)$/i.test(words[0]) ? 2 : 1;
    for (let idx = words.length - 1; idx >= minKeep; idx--) {
      const w = words[idx];
      if (w.length <= 2 && w.endsWith(".")) continue;
      words[idx] = w[0].toUpperCase() + ".";
      const cand = words.join(" ");
      if (ctx.measureText(cand).width <= maxW) return cand;
    }
    if (minKeep > 1 && words.length > 1) {
      const w = words[1];
      if (!(w.length <= 2 && w.endsWith("."))) {
        words[1] = w[0].toUpperCase() + ".";
        const cand = words.join(" ");
        if (ctx.measureText(cand).width <= maxW) return cand;
      }
    }
    return fitText(words.join(" "), ctx, maxW);
  }

  function setCanvasFont(ctx, weight, ptSize) {
    ctx.font = `${weight} ${ptSize}px Tahoma, "Segoe UI", Arial, sans-serif`;
  }

  function renderRoomsCanvas(ctx, state) {
    const padX = 4.0;
    const padY = 4.0;
    const colGap = 6.0;
    const rowGap = 4.5;
    const pw = BOOKLET_W - 2 * padX;
    const colW = (pw - 3 * colGap) / 4.0;
    const hAvail = BOOKLET_H - 2 * padY;

    const hdrNavy = "#1B2A4A";
    const boxBorder = "#2B3A4E";
    const goldBrown = "#8C6214";
    const slateNavy = "#23406E";
    const muted = "#758090";

    const rooms = state.rooms || [];
    if (!rooms.length) return;

    const pMap = new Map((state.participants || []).map((p) => [p.id, p]));
    const nRows = Math.ceil(rooms.length / 4);
    const rawCardH = (hAvail - rowGap * Math.max(0, nRows - 1)) / nRows;
    const cardH = Math.min(44.0, rawCardH);
    const hdrH = Math.min(11.8, cardH * 0.28);
    const bodyH = cardH - hdrH;

    let maxSlotsAll = 3;
    for (const rm of rooms) {
      const s = Math.max(Number(rm.capacity || 3), (rm.members || []).length);
      if (s > maxSlotsAll) maxSlotsAll = s;
    }
    const fsHdr = Math.max(6.4, Math.min(7.6, hdrH * 0.64));
    const fsRow = Math.max(5.6, Math.min(7.0, (bodyH / Math.max(3, maxSlotsAll)) * 0.68));

    ctx.textBaseline = "middle";
    ctx.textAlign = "center";

    for (let rowI = 0; rowI < nRows; rowI++) {
      const y0 = padY + rowI * (cardH + rowGap);
      const chunk = rooms.slice(rowI * 4, rowI * 4 + 4);
      for (let colI = 0; colI < chunk.length; colI++) {
        const rm = chunk[colI];
        const x0 = padX + colI * (colW + colGap);

        // Body box (no horizontal dividers inside)
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(x0, y0 + hdrH, colW, bodyH);
        ctx.strokeStyle = boxBorder;
        ctx.lineWidth = 0.6;
        ctx.strokeRect(x0, y0 + hdrH, colW, bodyH);

        // Header box
        ctx.fillStyle = hdrNavy;
        ctx.fillRect(x0, y0, colW, hdrH);
        ctx.strokeRect(x0, y0, colW, hdrH);

        const gen = rm.gender ? ` (${rm.gender})` : "";
        const rawHdr = rm.note ? `${rm.number}${gen} - ${rm.note}` : `${rm.number}${gen}`;
        setCanvasFont(ctx, "700", fsHdr);
        const hTxt = fitText(rawHdr, ctx, colW - 6);
        ctx.fillStyle = "#FFFFFF";
        ctx.fillText(hTxt, x0 + colW / 2, y0 + hdrH / 2 + 0.3);

        const members = rm.members || [];
        const cap = Number(rm.capacity || 3);
        const slots = Math.max(cap, members.length);
        const lineH = bodyH / Math.max(1, slots);

        for (let sI = 0; sI < slots; sI++) {
          const ly = y0 + hdrH + (sI + 0.5) * lineH + 0.3;
          if (sI < members.length) {
            const mObj = pMap.get(members[sI]) || members[sI];
            const isFirst = sI === 0;
            setCanvasFont(ctx, isFirst ? "700" : "400", fsRow);
            const txt = compactPersonName(mObj, ctx, colW - 6);
            ctx.fillStyle = isFirst ? goldBrown : slateNavy;
            ctx.fillText(txt, x0 + colW / 2, ly);
          } else if (sI < cap) {
            setCanvasFont(ctx, "400", fsRow);
            ctx.fillStyle = muted;
            ctx.fillText("-", x0 + colW / 2, ly);
          }
        }
      }
    }
  }

  function renderBusesCanvas(ctx, state) {
    const padX = 3.0;
    const padY = 4.0;
    const busGap = 5.0;
    const pw = BOOKLET_W - 2 * padX;

    const hdrNavy = "#1B2A4A";
    const borderC = "#9BA8B8";
    const zebraC = "#F6F8FB";
    const txtC = "#141920";
    const muted = "#758090";

    const buses = state.buses || [];
    if (!buses.length) return;
    const pMap = new Map((state.participants || []).map((p) => [p.id, p]));
    const nBus = Math.max(1, buses.length);
    const maxBusLen = Math.max(0, ...buses.map((b) => (b.members || []).length));
    const displayRows = Math.max(39, maxBusLen);

    const hAvail = BOOKLET_H - 2 * padY;
    const hdrH = 21.0;
    const rowH = (hAvail - hdrH) / displayRows;
    const fsHdr = 6.6;
    const fsRow = Math.max(5.2, Math.min(6.4, rowH * 0.58));

    const busW = (pw - (nBus - 1) * busGap) / nBus;
    const noW = 15.5;
    const nmW = busW - noW;

    ctx.textBaseline = "middle";

    for (let bIdx = 0; bIdx < buses.length; bIdx++) {
      const bus = buses[bIdx];
      const bx = padX + bIdx * (busW + busGap);
      const members = bus.members || [];

      ctx.fillStyle = hdrNavy;
      ctx.fillRect(bx, padY, noW, hdrH);
      ctx.fillRect(bx + noW, padY, nmW, hdrH);
      ctx.strokeStyle = hdrNavy;
      ctx.lineWidth = 0.5;
      ctx.strokeRect(bx, padY, noW, hdrH);
      ctx.strokeRect(bx + noW, padY, nmW, hdrH);

      setCanvasFont(ctx, "700", fsHdr);
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.fillText("No", bx + noW / 2, padY + hdrH / 2 + 0.3);
      ctx.fillText("Peserta Retreat", bx + noW + nmW / 2, padY + hdrH * 0.33 + 0.3);
      const line2 = members.length
        ? `${bus.name.toUpperCase()} (${members.length} org)`
        : bus.name.toUpperCase();
      ctx.fillText(line2, bx + noW + nmW / 2, padY + hdrH * 0.72 + 0.3);

      for (let rI = 0; rI < displayRows; rI++) {
        const ry = padY + hdrH + rI * rowH;
        ctx.fillStyle = rI % 2 === 1 ? zebraC : "#FFFFFF";
        ctx.fillRect(bx, ry, noW, rowH);
        ctx.fillRect(bx + noW, ry, nmW, rowH);
        ctx.strokeStyle = borderC;
        ctx.lineWidth = 0.45;
        ctx.strokeRect(bx, ry, noW, rowH);
        ctx.strokeRect(bx + noW, ry, nmW, rowH);

        const ty = ry + rowH / 2 + 0.3;
        if (rI < members.length) {
          const isFirst = rI === 0;
          setCanvasFont(ctx, isFirst ? "700" : "400", fsRow);
          ctx.fillStyle = txtC;
          ctx.textAlign = "center";
          ctx.fillText(String(rI + 1), bx + noW / 2, ty);

          const mObj = pMap.get(members[rI]) || members[rI];
          const nmTxt = compactPersonName(mObj, ctx, nmW - 5);
          ctx.textAlign = "left";
          ctx.fillText(nmTxt, bx + noW + 2.5, ty);
        } else {
          setCanvasFont(ctx, "400", fsRow);
          ctx.fillStyle = muted;
          ctx.textAlign = "center";
          ctx.fillText("-", bx + noW / 2, ty);
          ctx.textAlign = "left";
          ctx.fillText("-", bx + noW + 2.5, ty);
        }
      }
    }
  }

  function renderBookletCanvas(state, tab) {
    const canvas = document.createElement("canvas");
    canvas.width = PNG_W;
    canvas.height = PNG_H;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, PNG_W, PNG_H);
    ctx.save();
    ctx.scale(PNG_W / BOOKLET_W, PNG_H / BOOKLET_H);
    if (tab === "buses") renderBusesCanvas(ctx, state);
    else renderRoomsCanvas(ctx, state);
    ctx.restore();
    return canvas;
  }

  function dataUrlToUint8(dataUrl) {
    const b64 = dataUrl.split(",")[1];
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function concatChunks(chunks) {
    let total = 0;
    for (const c of chunks) total += c.length;
    const out = new Uint8Array(total);
    let pos = 0;
    for (const c of chunks) {
      out.set(c, pos);
      pos += c.length;
    }
    return out;
  }

  function buildPdfBytesFromJpeg(jpegBytes, pxW, pxH, ptW, ptH) {
    const wPt = (ptW || BOOKLET_W).toFixed(2);
    const hPt = (ptH || BOOKLET_H).toFixed(2);
    const contentStr = `q\n${wPt} 0 0 ${hPt} 0 0 cm\n/Im0 Do\nQ\n`;
    const contentBytes = utf8Bytes(contentStr);

    const chunks = [];
    let offset = 0;
    const offsets = [0];

    function pushBytes(u8) {
      chunks.push(u8);
      offset += u8.length;
    }
    function pushStr(s) {
      pushBytes(utf8Bytes(s));
    }

    pushStr("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");

    offsets.push(offset);
    pushStr("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

    offsets.push(offset);
    pushStr("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

    offsets.push(offset);
    pushStr(
      `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt} ${hPt}] /Resources << /ProcSet [/PDF /ImageC] /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
    );

    offsets.push(offset);
    pushStr(
      `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pxW} /Height ${pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
    );
    pushBytes(jpegBytes);
    pushStr("\nendstream\nendobj\n");

    offsets.push(offset);
    pushStr(`5 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
    pushBytes(contentBytes);
    pushStr("endstream\nendobj\n");

    const xrefOffset = offset;
    pushStr(`xref\n0 ${offsets.length}\n`);
    pushStr("0000000000 65535 f \n");
    for (let i = 1; i < offsets.length; i++) {
      pushStr(String(offsets[i]).padStart(10, "0") + " 00000 n \n");
    }
    pushStr(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

    return concatChunks(chunks);
  }

  // --- Pure JS STORE-mode ZIP builder (OOXML .xlsx & .docx) ---
  const CRC_TABLE = (() => {
    const tbl = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      tbl[n] = c >>> 0;
    }
    return tbl;
  })();

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  function buildZip(entries) {
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const entry of entries) {
      const nameBytes = utf8Bytes(entry.name);
      const dataBytes = entry.data instanceof Uint8Array ? entry.data : utf8Bytes(entry.data);
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      const lfh = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(lfh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
      lv.setUint16(8, 0, true);      // STORE
      lv.setUint16(10, 0, true);
      lv.setUint16(12, 0x5421, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      lfh.set(nameBytes, 30);

      localParts.push(lfh, dataBytes);

      const cdh = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(cdh.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0x5421, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      cdh.set(nameBytes, 46);
      centralParts.push(cdh);

      offset += lfh.length + size;
    }

    const centralBytes = concatChunks(centralParts);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, centralBytes.length, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return concatChunks([...localParts, centralBytes, eocd]);
  }

  function colLetters(col1) {
    let n = col1;
    let s = "";
    while (n > 0) {
      const rem = (n - 1) % 26;
      s = String.fromCharCode(65 + rem) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function buildXlsxBytes(state) {
    const pMap = new Map((state.participants || []).map((p) => [p.id, p]));
    const rooms = state.rooms || [];
    const buses = state.buses || [];

    // Style indices in xl/styles.xml:
    // 0: default (Tahoma 9.5)
    // 1: title (Tahoma 12 bold navy center)
    // 2: section banner (Tahoma 10 bold navy, sand/blue fill, left, thin border)
    // 3: room header (Tahoma 10 bold navy, sand fill, center, thin border)
    // 4: room member cell (Tahoma 9.5, left wrap, thin border)
    // 5: bus table header (Tahoma 10 bold white, navy fill, center, thin border)
    // 6: bus No cell white (Tahoma 9.5 center, thin border)
    // 7: bus No cell zebra (Tahoma 9.5 center, F9FAFC fill, thin border)
    // 8: bus Name cell white (Tahoma 9.5 left, thin border)
    // 9: bus Name cell zebra (Tahoma 9.5 left, F9FAFC fill, thin border)
    function cellStr(col, row, val, styleIdx) {
      const ref = `${colLetters(col)}${row}`;
      const txt = val == null ? "" : String(val);
      return `<c r="${ref}" t="inlineStr" s="${styleIdx}"><is><t xml:space="preserve">${xmlEscape(txt)}</t></is></c>`;
    }
    function cellNum(col, row, val, styleIdx) {
      const ref = `${colLetters(col)}${row}`;
      return `<c r="${ref}" s="${styleIdx}"><v>${Number(val)}</v></c>`;
    }

    // --- Sheet 1: Susunan Kamar ---
    const s1Rows = [];
    const s1Merges = ["A1:D1"];
    s1Rows.push(`<row r="1" ht="24" customHeight="1">${cellStr(1, 1, "SUSUNAN KAMAR RETREAT XIII SD/SMP METHODIST-11 (2027)", 1)}</row>`);

    const secOrder = [];
    const bySec = new Map();
    for (const rm of rooms) {
      const sec = rm.section || "Lainnya";
      if (!bySec.has(sec)) {
        secOrder.push(sec);
        bySec.set(sec, []);
      }
      bySec.get(sec).push(rm);
    }

    let curRow = 3;
    for (const sec of secOrder) {
      s1Merges.push(`A${curRow}:D${curRow}`);
      let rowXml = cellStr(1, curRow, sec, 2);
      for (let c = 2; c <= 4; c++) rowXml += cellStr(c, curRow, "", 2);
      s1Rows.push(`<row r="${curRow}" ht="20" customHeight="1">${rowXml}</row>`);
      curRow++;

      const secRooms = bySec.get(sec);
      for (let idx = 0; idx < secRooms.length; idx += 4) {
        const chunk = secRooms.slice(idx, idx + 4);
        let maxSlots = 1;
        for (const rm of chunk) {
          const sl = Math.max(Number(rm.capacity || 3), (rm.members || []).length);
          if (sl > maxSlots) maxSlots = sl;
        }

        let hdrCells = "";
        for (let colI = 0; colI < 4; colI++) {
          if (colI < chunk.length) {
            const rm = chunk[colI];
            const gen = rm.gender ? ` (${rm.gender})` : "";
            const note = rm.note ? ` — ${rm.note}` : "";
            hdrCells += cellStr(colI + 1, curRow, `Kamar ${rm.number}${gen}${note}`, 3);
          } else {
            hdrCells += cellStr(colI + 1, curRow, "", 4);
          }
        }
        s1Rows.push(`<row r="${curRow}" ht="20" customHeight="1">${hdrCells}</row>`);
        curRow++;

        for (let sI = 0; sI < maxSlots; sI++) {
          let mCells = "";
          for (let colI = 0; colI < 4; colI++) {
            let txt = "";
            if (colI < chunk.length) {
              const rm = chunk[colI];
              const members = rm.members || [];
              if (sI < members.length) {
                const p = pMap.get(members[sI]);
                txt = p ? formatMemberFull(p) : members[sI];
              } else if (sI < Number(rm.capacity || 3)) {
                txt = "-";
              }
            }
            mCells += cellStr(colI + 1, curRow, txt, 4);
          }
          s1Rows.push(`<row r="${curRow}" ht="18" customHeight="1">${mCells}</row>`);
          curRow++;
        }
        curRow++;
      }
    }

    const sheet1Xml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
      `<cols><col min="1" max="4" width="28" customWidth="1"/></cols>` +
      `<sheetData>${s1Rows.join("")}</sheetData>` +
      `<mergeCells count="${s1Merges.length}">${s1Merges.map((r) => `<mergeCell ref="${r}"/>`).join("")}</mergeCells>` +
      `</worksheet>`;

    // --- Sheet 2: Pembagian Bus ---
    const s2Rows = [];
    const lastBusCol = colLetters(Math.max(1, buses.length * 2));
    s2Rows.push(`<row r="1" ht="24" customHeight="1">${cellStr(1, 1, "PEMBAGIAN BUS RETREAT XIII SD/SMP METHODIST-11 (2027)", 1)}</row>`);

    let bHdrCells = "";
    for (let bIdx = 0; bIdx < buses.length; bIdx++) {
      const b = buses[bIdx];
      bHdrCells += cellStr(bIdx * 2 + 1, 3, "No", 5);
      bHdrCells += cellStr(bIdx * 2 + 2, 3, `Peserta ${b.name} (${(b.members || []).length} org)`, 5);
    }
    s2Rows.push(`<row r="3" ht="22" customHeight="1">${bHdrCells}</row>`);

    const maxBusLen = Math.max(1, ...buses.map((b) => (b.members || []).length));
    for (let rI = 0; rI < maxBusLen; rI++) {
      const xlRow = 4 + rI;
      const zebra = rI % 2 === 1;
      let rowCells = "";
      for (let bIdx = 0; bIdx < buses.length; bIdx++) {
        const members = buses[bIdx].members || [];
        const cNo = bIdx * 2 + 1;
        const cNm = bIdx * 2 + 2;
        if (rI < members.length) {
          const p = pMap.get(members[rI]);
          rowCells += cellNum(cNo, xlRow, rI + 1, zebra ? 7 : 6);
          rowCells += cellStr(cNm, xlRow, p ? formatMemberFull(p) : members[rI], zebra ? 9 : 8);
        } else {
          rowCells += cellStr(cNo, xlRow, "", zebra ? 7 : 6);
          rowCells += cellStr(cNm, xlRow, "", zebra ? 9 : 8);
        }
      }
      s2Rows.push(`<row r="${xlRow}" ht="18" customHeight="1">${rowCells}</row>`);
    }

    const s2Cols = buses
      .map(
        (_, i) =>
          `<col min="${i * 2 + 1}" max="${i * 2 + 1}" width="5" customWidth="1"/>` +
          `<col min="${i * 2 + 2}" max="${i * 2 + 2}" width="34" customWidth="1"/>`
      )
      .join("");

    const sheet2Xml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
      `<cols>${s2Cols}</cols>` +
      `<sheetData>${s2Rows.join("")}</sheetData>` +
      `<mergeCells count="1"><mergeCell ref="A1:${lastBusCol}1"/></mergeCells>` +
      `</worksheet>`;

    const stylesXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
      `<fonts count="4">` +
      `<font><sz val="9.5"/><name val="Tahoma"/></font>` +
      `<font><b/><sz val="12"/><color rgb="FF1B365D"/><name val="Tahoma"/></font>` +
      `<font><b/><sz val="10"/><color rgb="FF1B365D"/><name val="Tahoma"/></font>` +
      `<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Tahoma"/></font>` +
      `</fonts>` +
      `<fills count="6">` +
      `<fill><patternFill patternType="none"/></fill>` +
      `<fill><patternFill patternType="gray125"/></fill>` +
      `<fill><patternFill patternType="solid"><fgColor rgb="FFDCE6F2"/></patternFill></fill>` +
      `<fill><patternFill patternType="solid"><fgColor rgb="FFF5EBDD"/></patternFill></fill>` +
      `<fill><patternFill patternType="solid"><fgColor rgb="FF1B365D"/></patternFill></fill>` +
      `<fill><patternFill patternType="solid"><fgColor rgb="FFF9FAFC"/></patternFill></fill>` +
      `</fills>` +
      `<borders count="2">` +
      `<border><left/><right/><top/><bottom/><diagonal/></border>` +
      `<border>` +
      `<left style="thin"><color rgb="FFB8C4D4"/></left>` +
      `<right style="thin"><color rgb="FFB8C4D4"/></right>` +
      `<top style="thin"><color rgb="FFB8C4D4"/></top>` +
      `<bottom style="thin"><color rgb="FFB8C4D4"/></bottom>` +
      `<diagonal/></border>` +
      `</borders>` +
      `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
      `<cellXfs count="10">` +
      `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
      `<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>` +
      `<xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>` +
      `<xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>` +
      `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1" wrapText="1"/></xf>` +
      `<xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>` +
      `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>` +
      `<xf numFmtId="0" fontId="0" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>` +
      `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>` +
      `<xf numFmtId="0" fontId="0" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>` +
      `</cellXfs>` +
      `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
      `</styleSheet>`;

    const contentTypesXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
      `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
      `<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
      `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
      `</Types>`;

    const rootRelsXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
      `</Relationships>`;

    const workbookXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
      `<sheets>` +
      `<sheet name="Susunan Kamar" sheetId="1" r:id="rId1"/>` +
      `<sheet name="Pembagian Bus" sheetId="2" r:id="rId2"/>` +
      `</sheets>` +
      `</workbook>`;

    const wbRelsXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
      `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>` +
      `<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
      `</Relationships>`;

    return buildZip([
      { name: "[Content_Types].xml", data: contentTypesXml },
      { name: "_rels/.rels", data: rootRelsXml },
      { name: "xl/workbook.xml", data: workbookXml },
      { name: "xl/_rels/workbook.xml.rels", data: wbRelsXml },
      { name: "xl/styles.xml", data: stylesXml },
      { name: "xl/worksheets/sheet1.xml", data: sheet1Xml },
      { name: "xl/worksheets/sheet2.xml", data: sheet2Xml },
    ]);
  }

  function buildDocxBytes(state) {
    const pMap = new Map((state.participants || []).map((p) => [p.id, p]));
    const buses = state.buses || [];
    const rooms = state.rooms || [];

    function wRun(txt, opts) {
      const o = opts || {};
      const rPr = [];
      rPr.push(`<w:rFonts w:ascii="Tahoma" w:hAnsi="Tahoma" w:cs="Tahoma"/>`);
      if (o.bold) rPr.push(`<w:b/>`);
      if (o.color) rPr.push(`<w:color w:val="${o.color}"/>`);
      if (o.szHalf) rPr.push(`<w:sz w:val="${o.szHalf}"/><w:szCs w:val="${o.szHalf}"/>`);
      return `<w:r><w:rPr>${rPr.join("")}</w:rPr><w:t xml:space="preserve">${xmlEscape(txt)}</w:t></w:r>`;
    }

    function wPara(runsXml, opts) {
      const o = opts || {};
      const pPr = [];
      if (o.align) pPr.push(`<w:jc w:val="${o.align}"/>`);
      const before = o.before != null ? o.before : 0;
      const after = o.after != null ? o.after : 0;
      pPr.push(`<w:spacing w:before="${before}" w:after="${after}"/>`);
      return `<w:p><w:pPr>${pPr.join("")}</w:pPr>${runsXml}</w:p>`;
    }

    function wCell(parasXml, opts) {
      const o = opts || {};
      const m = o.mar || { top: 10, bottom: 10, left: 25, right: 25 };
      const tcPr = [`<w:tcW w:w="${o.wDxa}" w:type="dxa"/>`];
      if (o.fill) tcPr.push(`<w:shd w:val="clear" w:color="auto" w:fill="${o.fill}"/>`);
      tcPr.push(
        `<w:tcMar>` +
          `<w:top w:w="${m.top}" w:type="dxa"/>` +
          `<w:bottom w:w="${m.bottom}" w:type="dxa"/>` +
          `<w:left w:w="${m.left}" w:type="dxa"/>` +
          `<w:right w:w="${m.right}" w:type="dxa"/>` +
          `</w:tcMar>`
      );
      return `<w:tc><w:tcPr>${tcPr.join("")}</w:tcPr>${parasXml}</w:tc>`;
    }

    const tblBordersXml =
      `<w:tblBorders>` +
      `<w:top w:val="single" w:sz="4" w:space="0" w:color="9BA8B8"/>` +
      `<w:left w:val="single" w:sz="4" w:space="0" w:color="9BA8B8"/>` +
      `<w:bottom w:val="single" w:sz="4" w:space="0" w:color="9BA8B8"/>` +
      `<w:right w:val="single" w:sz="4" w:space="0" w:color="9BA8B8"/>` +
      `<w:insideH w:val="single" w:sz="4" w:space="0" w:color="9BA8B8"/>` +
      `<w:insideV w:val="single" w:sz="4" w:space="0" w:color="9BA8B8"/>` +
      `</w:tblBorders>`;

    // --- Table 1: Pembagian Bus (14.00 cm total = 7938 dxa) ---
    const maxLen = Math.max(39, ...buses.map((b) => (b.members || []).length));
    const busSzHalf = maxLen > 41 ? 12 : 12; // 6.0 pt Tahoma compact
    const nBus = Math.max(1, buses.length);
    const noDxa = 312; // ~0.55 cm
    const nmDxa = Math.floor((7938 - nBus * noDxa) / nBus);

    const busGridCols = [];
    for (let i = 0; i < nBus; i++) {
      busGridCols.push(`<w:gridCol w:w="${noDxa}"/>`, `<w:gridCol w:w="${nmDxa}"/>`);
    }

    let busHdrCells = "";
    for (const b of buses) {
      const cnt = (b.members || []).length;
      const line2 = cnt ? `${b.name.toUpperCase()} (${cnt})` : b.name.toUpperCase();
      busHdrCells += wCell(
        wPara(wRun("No", { bold: true, color: "FFFFFF", szHalf: 13 }), { align: "center" }),
        { wDxa: noDxa, fill: "1B2A4A", mar: { top: 16, bottom: 16, left: 20, right: 20 } }
      );
      busHdrCells += wCell(
        wPara(wRun("Peserta Retreat", { bold: true, color: "FFFFFF", szHalf: 13 }), { align: "center" }) +
          wPara(wRun(line2, { bold: true, color: "FFFFFF", szHalf: 13 }), { align: "center" }),
        { wDxa: nmDxa, fill: "1B2A4A", mar: { top: 16, bottom: 16, left: 20, right: 20 } }
      );
    }

    const busRowsXml = [`<w:tr>${busHdrCells}</w:tr>`];
    for (let rI = 0; rI < maxLen; rI++) {
      const fill = rI % 2 === 1 ? "F6F8FB" : null;
      let cells = "";
      for (const b of buses) {
        const members = b.members || [];
        if (rI < members.length) {
          const mObj = pMap.get(members[rI]);
          const disp = cleanDisplayName(mObj ? mObj.name : members[rI]);
          const isFirst = rI === 0;
          cells += wCell(
            wPara(wRun(String(rI + 1), { bold: isFirst, color: "141920", szHalf: busSzHalf }), { align: "center" }),
            { wDxa: noDxa, fill, mar: { top: 6, bottom: 6, left: 18, right: 18 } }
          );
          cells += wCell(
            wPara(wRun(disp, { bold: isFirst, color: "141920", szHalf: busSzHalf }), { align: "left" }),
            { wDxa: nmDxa, fill, mar: { top: 6, bottom: 6, left: 28, right: 20 } }
          );
        } else {
          cells += wCell(
            wPara(wRun("-", { color: "758090", szHalf: busSzHalf }), { align: "center" }),
            { wDxa: noDxa, fill, mar: { top: 6, bottom: 6, left: 18, right: 18 } }
          );
          cells += wCell(
            wPara(wRun("-", { color: "758090", szHalf: busSzHalf }), { align: "left" }),
            { wDxa: nmDxa, fill, mar: { top: 6, bottom: 6, left: 28, right: 20 } }
          );
        }
      }
      busRowsXml.push(`<w:tr>${cells}</w:tr>`);
    }

    const tblBusXml =
      `<w:tbl>` +
      `<w:tblPr><w:tblW w:w="${nBus * (noDxa + nmDxa)}" w:type="dxa"/><w:jc w:val="center"/><w:tblLayout w:type="fixed"/>${tblBordersXml}</w:tblPr>` +
      `<w:tblGrid>${busGridCols.join("")}</w:tblGrid>` +
      `${busRowsXml.join("")}` +
      `</w:tbl>`;

    // --- Table 2: Susunan Kamar (4 cols x 3.50 cm = 1984 dxa each) ---
    const roomColDxa = 1984;
    const roomGridCols = Array(4).fill(`<w:gridCol w:w="${roomColDxa}"/>`).join("");
    const roomRowsXml = [];

    for (let idx = 0; idx < rooms.length; idx += 4) {
      const chunk = rooms.slice(idx, idx + 4);
      let hdrRowCells = "";
      let bodyRowCells = "";
      for (let colI = 0; colI < 4; colI++) {
        if (colI < chunk.length) {
          const rm = chunk[colI];
          const gen = rm.gender ? ` (${rm.gender})` : "";
          const note = rm.note ? ` - ${rm.note}` : "";
          hdrRowCells += wCell(
            wPara(wRun(`${rm.number}${gen}${note}`, { bold: true, color: "FFFFFF", szHalf: 14 }), { align: "center" }),
            { wDxa: roomColDxa, fill: "1B2A4A", mar: { top: 16, bottom: 16, left: 25, right: 25 } }
          );

          const members = rm.members || [];
          const cap = Number(rm.capacity || 3);
          const slots = Math.max(cap, members.length);
          let slotParas = "";
          for (let sI = 0; sI < slots; sI++) {
            const after = sI < slots - 1 ? 10 : 0;
            if (sI < members.length) {
              const mObj = pMap.get(members[sI]);
              const txt = cleanDisplayName(mObj ? mObj.name : members[sI]);
              const isFirst = sI === 0;
              slotParas += wPara(
                wRun(txt, {
                  bold: isFirst,
                  color: isFirst ? "8C6214" : "23406E",
                  szHalf: 14,
                }),
                { align: "center", after }
              );
            } else if (sI < cap) {
              slotParas += wPara(wRun("-", { color: "758090", szHalf: 14 }), { align: "center", after });
            }
          }
          bodyRowCells += wCell(slotParas || wPara(wRun("", { szHalf: 14 })), {
            wDxa: roomColDxa,
            mar: { top: 18, bottom: 18, left: 25, right: 25 },
          });
        } else {
          hdrRowCells += wCell(wPara(wRun("", { szHalf: 14 })), { wDxa: roomColDxa, mar: { top: 16, bottom: 16, left: 25, right: 25 } });
          bodyRowCells += wCell(wPara(wRun("", { szHalf: 14 })), { wDxa: roomColDxa, mar: { top: 18, bottom: 18, left: 25, right: 25 } });
        }
      }
      roomRowsXml.push(`<w:tr>${hdrRowCells}</w:tr>`, `<w:tr>${bodyRowCells}</w:tr>`);
    }

    const tblRoomsXml =
      `<w:tbl>` +
      `<w:tblPr><w:tblW w:w="${roomColDxa * 4}" w:type="dxa"/><w:jc w:val="center"/><w:tblLayout w:type="fixed"/>${tblBordersXml}</w:tblPr>` +
      `<w:tblGrid>${roomGridCols}</w:tblGrid>` +
      `${roomRowsXml.join("")}` +
      `</w:tbl>`;

    const docXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">` +
      `<w:body>` +
      wPara(wRun("PEMBAGIAN BUS RETREAT XIII (2027)", { bold: true, color: "1B2A4A", szHalf: 19 }), {
        align: "center",
        after: 60,
      }) +
      tblBusXml +
      `<w:p><w:r><w:br w:type="page"/></w:r></w:p>` +
      wPara(wRun("SUSUNAN KAMAR RETREAT XIII (2027)", { bold: true, color: "1B2A4A", szHalf: 19 }), {
        align: "center",
        after: 60,
      }) +
      tblRoomsXml +
      `<w:sectPr>` +
      `<w:pgSz w:w="9356" w:h="12242"/>` +
      `<w:pgMar w:top="567" w:right="709" w:bottom="567" w:left="709" w:header="400" w:footer="400" w:gutter="0"/>` +
      `</w:sectPr>` +
      `</w:body></w:document>`;

    const contentTypesXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>` +
      `<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>` +
      `</Types>`;

    const rootRelsXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>` +
      `</Relationships>`;

    const docRelsXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
      `</Relationships>`;

    const stylesXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">` +
      `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>` +
      `</w:styles>`;

    return buildZip([
      { name: "[Content_Types].xml", data: contentTypesXml },
      { name: "_rels/.rels", data: rootRelsXml },
      { name: "word/_rels/document.xml.rels", data: docRelsXml },
      { name: "word/styles.xml", data: stylesXml },
      { name: "word/document.xml", data: docXml },
    ]);
  }

  function triggerDownload(bytesOrBlob, mimeType, filename) {
    const blob =
      bytesOrBlob instanceof Blob ? bytesOrBlob : new Blob([bytesOrBlob], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  function exportPng(state, tab) {
    const canvas = renderBookletCanvas(state, tab);
    const fname =
      tab === "buses"
        ? "Pembagian_Bus_Retreat_2027_SiapBuku.png"
        : "Susunan_Kamar_Retreat_2027_SiapBuku.png";
    if (canvas.toBlob) {
      canvas.toBlob((blob) => {
        if (blob) triggerDownload(blob, "image/png", fname);
      }, "image/png");
    } else {
      triggerDownload(dataUrlToUint8(canvas.toDataURL("image/png")), "image/png", fname);
    }
  }

  function exportPdf(state, tab) {
    const canvas = renderBookletCanvas(state, tab);
    const jpegBytes = dataUrlToUint8(canvas.toDataURL("image/jpeg", 0.95));
    const pdfBytes = buildPdfBytesFromJpeg(jpegBytes, PNG_W, PNG_H, BOOKLET_W, BOOKLET_H);
    const fname =
      tab === "buses"
        ? "Pembagian_Bus_Retreat_2027_SiapBuku.pdf"
        : "Susunan_Kamar_Retreat_2027_SiapBuku.pdf";
    triggerDownload(pdfBytes, "application/pdf", fname);
  }

  function exportXlsx(state) {
    const bytes = buildXlsxBytes(state);
    triggerDownload(
      bytes,
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Pembagian_Bus_dan_Kamar_Retreat_2027.xlsx"
    );
  }

  function exportDocx(state) {
    const bytes = buildDocxBytes(state);
    triggerDownload(
      bytes,
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Pembagian_Bus_dan_Kamar_Retreat_2027.docx"
    );
  }

  const api = {
    BOOKLET_W,
    BOOKLET_H,
    PNG_W,
    PNG_H,
    cleanDisplayName,
    compactPersonName,
    renderBookletCanvas,
    buildPdfBytesFromJpeg,
    buildZip,
    buildXlsxBytes,
    buildDocxBytes,
    exportPng,
    exportPdf,
    exportXlsx,
    exportDocx,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.RetreatExporters = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
