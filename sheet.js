// Export the current selection in order, using only the browser's canvas API.
(() => {
  'use strict';
  const clamp = (v, min, max) => Math.max(min, Math.min(v, max));
  const sans = '"DM Sans", Arial, sans-serif';
  const serif = 'Fraunces, Georgia, serif';
  const ink = '#252521';
  const accent = '#c24824';

  function load(photo) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not load ' + photo.label));
      img.src = photo.src;
    });
  }

  // Split long filenames without cutting surrogate pairs or dropping extensions.
  function wrap(ctx, label, width) {
    const lines = [];
    let line = '';
    for (const ch of label) {
      if (line && ctx.measureText(line + ch).width > width) {
        const split = Math.max(line.lastIndexOf(' '), line.lastIndexOf('-'), line.lastIndexOf('_'));
        const at = split > line.length / 2 ? split + 1 : line.length;
        lines.push(line.slice(0, at));
        line = line.slice(at);
      }
      line += ch;
    }
    lines.push(line);
    return lines;
  }

  window.makeFolioSheet = async function makeFolioSheet(photos) {
    const n = photos.length;
    if (!n || n > 40) throw new RangeError('Select between 1 and 40 photos for a contact sheet.');
    const items = photos.map(p => ({...p, label: String(p.label)}));
    if (document.fonts) await document.fonts.ready;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas is unavailable in this browser.');
    const width = 1440, pad = 60, span = width - 2 * pad;
    const cols = n <= 3 ? n : n === 4 ? 2 : n <= 9 ? 3 : n <= 16 ? 4 : n <= 25 ? 5 : 6;
    const gap = cols >= 5 ? 20 : 28;
    const cell = (span - gap * (cols - 1)) / cols;
    const fontSize = clamp(Math.round(cell / 20), 15, 24);
    const lineHeight = Math.ceil(fontSize * 1.32);
    const labelFont = '700 ' + fontSize + 'px ' + sans;
    const swatch = Math.round(fontSize * .91), strip = 5 * swatch + 8;
    ctx.font = labelFont;
    const rows = [];
    let top = 157;
    for (let i = 0; i < n; i += cols) {
      const group = items.slice(i, i + cols);
      const ratios = group.map(p => clamp(p.height / p.width || 1, .45, 1.8)).sort((a,b) => a-b);
      const ratio = (ratios[0] + ratios[ratios.length - 1]) / 2;
      const height = Math.round(cell * clamp(ratio, .68, n <= 3 ? 1.45 : 1.15));
      let lines = 1;
      for (const p of group) {
        p.below = ctx.measureText(p.label).width + strip + 14 > cell;
        p.lines = p.below ? wrap(ctx, p.label, cell - 1) : [p.label];
        lines = Math.max(lines, p.lines.length + Number(p.below));
      }
      const left = pad + (cols - group.length) * (cell + gap) / 2;
      rows.push({group, left, top, height});
      top += height + 12 + lines * lineHeight + gap;
    }
    const height = top - gap + pad;
    // Keep exports within common mobile canvas dimension and memory limits.
    const scale = Math.min(2.5, 4050 / height, Math.sqrt(14500000 / (width * height)));
    canvas.width = Math.floor(width * scale);
    canvas.height = Math.floor(height * scale);
    ctx.scale(scale, scale);
    ctx.imageSmoothingQuality = 'high';
    const rect = (colour, x, y, w, h) => {
      ctx.fillStyle = colour;
      ctx.fillRect(x, y, w, h);
    };
    const text = (str, font, colour, x, y) => {
      ctx.font = font;
      ctx.fillStyle = colour;
      ctx.fillText(str, x, y);
    };
    rect('#faf9f5', 0, 0, width, height);
    rect(accent, pad, 49, 6, 42);
    text('Folio', '700 45px ' + serif, ink, pad + 20, 85);
    rect('#cecdc6', pad + 155, 50, 1, 39);
    text('Contact sheet', '34px ' + serif, ink, pad + 181, 82);
    ctx.textAlign = 'right';
    text(n + (n === 1 ? ' photo' : ' photos'), '700 20px ' + sans, accent, width - pad, 78);
    ctx.textAlign = 'left';
    rect('#d9d7ce', pad, 122, span, 1);
    ctx.strokeStyle = 'rgba(35,30,20,.12)';
    ctx.lineWidth = .8;
    for (const row of rows) {
      for (const [i, p] of row.group.entries()) {
        const image = await load(p);
        const left = row.left + i * (cell + gap);
        const fit = Math.min(cell / image.naturalWidth, row.height / image.naturalHeight);
        const w = image.naturalWidth * fit, h = image.naturalHeight * fit;
        rect('#efeee8', left, row.top, cell, row.height);
        ctx.drawImage(image, left + (cell - w) / 2, row.top + (row.height - h) / 2, w, h);
        ctx.strokeRect(left, row.top, cell, row.height);
        const baseline = row.top + row.height + 12 + fontSize;
        p.lines.forEach((s, j) => text(s, labelFont, ink, left, baseline + j * lineHeight));
        let palette;
        try { palette = window.FolioColour?.analyse(image).palette; }
        catch { /* Keep the photograph and its label if sampling is unavailable. */ }
        if (palette?.length === 5) {
          const sx = p.below ? left : left + cell - strip;
          const sy = baseline - swatch + 1 + (p.below ? lineHeight * p.lines.length : 0);
          palette.forEach((colour, j) => {
            const x = sx + j * (swatch + 2);
            rect(colour, x, sy, swatch, swatch);
            ctx.strokeRect(x, sy, swatch, swatch);
          });
        }
      }
    }
    return new Promise((resolve, reject) => {
      canvas.toBlob(blob => {
        canvas.width = canvas.height = 1;
        if (blob) resolve(blob);
        else reject(new Error('Could not encode the contact sheet. Try a smaller selection.'));
      }, 'image/png');
    });
  };
})();
