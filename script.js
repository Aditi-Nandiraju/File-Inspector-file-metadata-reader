/* File Inspector — client-side metadata reader
 * Everything below runs in the browser only. No file is ever
 * sent to a server: File API + EXIF.js do all the work locally.
 */

(() => {
  const dropzone   = document.getElementById('dropzone');
  const fileInput  = document.getElementById('file-input');
  const tray       = document.getElementById('tray');
  const trayEmpty  = document.getElementById('tray-empty');
  const cardTpl    = document.getElementById('card-template');

  let specimenCount = 0;

  // ---------- helpers ----------

  const bytesToSize = (bytes) => {
    if (bytes === 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    const value = bytes / Math.pow(1024, i);
    return `${value.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
  };

  const formatDate = (date) => {
    if (!date || isNaN(date.getTime())) return null;
    return date.toLocaleString(undefined, {
      year: 'numeric', month: 'short', day: '2-digit',
      hour: '2-digit', minute: '2-digit',
    });
  };

  const ORIENTATIONS = {
    1: 'Normal', 2: 'Flipped horizontally', 3: 'Rotated 180°',
    4: 'Flipped vertically', 5: 'Rotated 90° CW + flipped', 6: 'Rotated 90° CW',
    7: 'Rotated 90° CCW + flipped', 8: 'Rotated 90° CCW',
  };

  // EXIF.js gives GPS as [deg, min, sec] arrays + a ref (N/S/E/W)
  const dmsToDecimal = (dms, ref) => {
    if (!dms) return null;
    const [deg, min, sec] = dms.map((n) => (n && n.numerator !== undefined ? n.numerator / n.denominator : n));
    let decimal = deg + min / 60 + sec / 3600;
    if (ref === 'S' || ref === 'W') decimal *= -1;
    return decimal;
  };

  const addRow = (dl, label, value, accentClass) => {
    if (value === null || value === undefined || value === '') return false;
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = value;
    if (accentClass) dd.classList.add(accentClass);
    dl.append(dt, dd);
    return true;
  };

  const setNote = (card, text) => {
    const block = card.querySelector('[data-block="note"]');
    block.hidden = false;
    block.querySelector('.data-note').textContent = text;
  };

  // ---------- card lifecycle ----------

  const createCard = (file) => {
    trayEmpty.style.display = 'none';
    specimenCount += 1;
    const tag = `EXH-${String(specimenCount).padStart(3, '0')}`;

    const node = cardTpl.content.firstElementChild.cloneNode(true);
    node.classList.add('scanning');
    node.querySelector('.card-tag').textContent = tag;
    node.querySelector('.card-name').textContent = file.name;
    node.querySelector('.card-remove').addEventListener('click', () => node.remove());

    tray.appendChild(node);
    return node;
  };

  const finishCard = (card) => {
    card.classList.remove('scanning');
    card.classList.add('done');
  };

  // ---------- File API section (every file) ----------

  const renderFileApiBlock = (card, file) => {
    const dl = card.querySelector('[data-rows="file"]');
    addRow(dl, 'Name', file.name);
    addRow(dl, 'Size', bytesToSize(file.size));
    addRow(dl, 'MIME type', file.type || 'unknown');
    const modified = formatDate(new Date(file.lastModified));
    addRow(dl, 'Last modified', modified || 'not reported by browser');
  };

  // ---------- image dimension + preview ----------

  const renderImagePreviewAndDimensions = (card, file) =>
    new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const img = card.querySelector('.card-thumb');
      img.hidden = false;
      img.alt = `Preview of ${file.name}`;
      img.src = url;

      const probe = new Image();
      probe.onload = () => {
        const block = card.querySelector('[data-block="image"]');
        block.hidden = false;
        const dl = card.querySelector('[data-rows="image"]');
        addRow(dl, 'Width', `${probe.naturalWidth}px`);
        addRow(dl, 'Height', `${probe.naturalHeight}px`);
        addRow(dl, 'Aspect ratio', (probe.naturalWidth / probe.naturalHeight).toFixed(3));
        resolve();
      };
      probe.onerror = () => resolve();
      probe.src = url;
    });

  // ---------- EXIF (images only) ----------

  const renderExif = (card, file) =>
    new Promise((resolve) => {
      if (typeof EXIF === 'undefined') {
        setNote(card, 'EXIF.js did not load — check your network connection.');
        return resolve();
      }

      EXIF.getData(file, function () {
        const tags = EXIF.getAllTags(this);
        const block = card.querySelector('[data-block="exif"]');
        const dl = card.querySelector('[data-rows="exif"]');
        let found = false;

        found = addRow(dl, 'Camera make', tags.Make) || found;
        found = addRow(dl, 'Camera model', tags.Model) || found;
        found = addRow(dl, 'Lens', tags.LensModel || tags.LensMake) || found;
        found = addRow(dl, 'Orientation', ORIENTATIONS[tags.Orientation]) || found;

        const taken = tags.DateTimeOriginal || tags.DateTime;
        if (taken) {
          // EXIF dates look like "2024:03:11 14:22:05"
          const iso = taken.replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3');
          found = addRow(dl, 'Date taken', formatDate(new Date(iso)) || taken) || found;
        }

        if (tags.ExposureTime) found = addRow(dl, 'Exposure', `${tags.ExposureTime}s`) || found;
        if (tags.FNumber) found = addRow(dl, 'Aperture', `f/${tags.FNumber}`) || found;
        if (tags.ISOSpeedRatings) found = addRow(dl, 'ISO', String(tags.ISOSpeedRatings)) || found;
        if (tags.FocalLength) found = addRow(dl, 'Focal length', `${tags.FocalLength}mm`) || found;

        const lat = dmsToDecimal(tags.GPSLatitude, tags.GPSLatitudeRef);
        const lon = dmsToDecimal(tags.GPSLongitude, tags.GPSLongitudeRef);
        if (lat !== null && lon !== null) {
          found = addRow(dl, 'GPS latitude', lat.toFixed(6), 'accent-cyan') || found;
          found = addRow(dl, 'GPS longitude', lon.toFixed(6), 'accent-cyan') || found;
          const dt = document.createElement('dt');
          dt.textContent = 'Map';
          const dd = document.createElement('dd');
          const link = document.createElement('a');
          link.href = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=15/${lat}/${lon}`;
          link.target = '_blank';
          link.rel = 'noopener';
          link.textContent = 'view on map ↗';
          link.classList.add('accent-cyan');
          dd.appendChild(link);
          dl.append(dt, dd);
          found = true;
        }

        if (found) {
          block.hidden = false;
        } else {
          setNote(card, 'No EXIF data found — the image may have been stripped of metadata (common after web uploads, screenshots, or messaging apps).');
        }
        resolve();
      });
    });

  // ---------- PDF ----------

  const renderPdfPreview = (card) => {
    card.querySelector('.card-thumb-pdf').hidden = false;
    setNote(card, "PDFs don't carry EXIF metadata — showing browser File API details only.");
  };

  // ---------- orchestration ----------

  const processFile = async (file) => {
    const card = createCard(file);
    renderFileApiBlock(card, file);

    if (file.type.startsWith('image/')) {
      await renderImagePreviewAndDimensions(card, file);
      await renderExif(card, file);
    } else if (file.type === 'application/pdf') {
      renderPdfPreview(card);
    } else {
      setNote(card, 'Unsupported file type — only images and PDFs are inspected.');
    }

    finishCard(card);
  };

  const handleFiles = (fileList) => {
    Array.from(fileList).forEach((file) => processFile(file));
  };

  // ---------- input wiring ----------

  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); }
  });

  fileInput.addEventListener('change', (e) => {
    handleFiles(e.target.files);
    fileInput.value = '';
  });

  ['dragenter', 'dragover'].forEach((evt) =>
    dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      dropzone.classList.add('drag-over');
    })
  );

  ['dragleave', 'drop'].forEach((evt) =>
    dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      dropzone.classList.remove('drag-over');
    })
  );

  dropzone.addEventListener('drop', (e) => {
    if (e.dataTransfer.files.length) handleFiles(e.dataTransfer.files);
  });
})();
