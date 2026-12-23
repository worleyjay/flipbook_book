(function (Drupal, once) {
  'use strict';

  const LIMIT = 25 * 1024 * 1024;
  const MAX_PAGES = 500;
  const allowed = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR', 'TD', 'TH', 'EM', 'STRONG', 'B', 'I', 'U', 'S', 'SUP', 'SUB', 'BR', 'HR', 'BLOCKQUOTE', 'SPAN', 'DIV', 'A', 'IMG']);
  const discarded = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'FORM', 'TEMPLATE', 'LINK', 'META', 'BASE']);

  // Parse only in an inert template and reconstruct allowed DOM nodes.
  // Never insert HTML emitted by a document converter directly into the page.
  function safeCopy(node, parent) {
    if (node.nodeType === Node.TEXT_NODE) {
      parent.append(document.createTextNode(node.textContent));
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE || node.namespaceURI !== 'http://www.w3.org/1999/xhtml' || discarded.has(node.tagName)) {
      return;
    }
    if (!allowed.has(node.tagName)) {
      node.childNodes.forEach(child => safeCopy(child, parent));
      return;
    }
    const el = document.createElement(node.tagName.toLowerCase());
    if (node.tagName === 'A') {
      const href = node.getAttribute('href') || '';
      // Only explicit HTTP(S) and email links; no document-supplied script URLs.
      if (/^(https?:\/\/|mailto:)/i.test(href)) {
        el.setAttribute('href', href);
        el.setAttribute('rel', 'noopener noreferrer');
      }
    }
    if (node.tagName === 'IMG') {
      const src = node.getAttribute('src') || '';
      if (!/^data:image\/(png|jpeg|gif|webp);base64,[a-z0-9+/=\s]+$/i.test(src)) return;
      el.src = src;
      el.alt = node.getAttribute('alt') || '';
      el.loading = 'lazy';
    }
    if (node.tagName === 'TD' || node.tagName === 'TH') {
      for (const attr of ['colspan', 'rowspan']) {
        const value = Number(node.getAttribute(attr));
        if (Number.isInteger(value) && value > 0 && value <= 100) el.setAttribute(attr, String(value));
      }
    }
    node.childNodes.forEach(child => safeCopy(child, el));
    parent.append(el);
  }

  function newPage() {
    const node = document.createElement('article');
    node.className = 'flipbook-book-page';
    return node;
  }

  function addPage(pages, page) {
    if (pages.length >= MAX_PAGES) throw new Error('Too many pages');
    pages.push(page);
  }

  async function wordPages(buffer) {
    if (!window.mammoth) throw new Error('Word parser missing');
    const result = await window.mammoth.convertToHtml({ arrayBuffer: buffer }, {
      externalFileAccess: false,
      includeDefaultStyleMap: true,
    });
    const template = document.createElement('template');
    template.innerHTML = result.value;
    const clean = document.createElement('div');
    template.content.childNodes.forEach(node => safeCopy(node, clean));
    const pages = [];
    let page = newPage();
    let length = 0;
    let blocks = 0;
    Array.from(clean.childNodes).forEach(block => {
      if (block.nodeType === Node.TEXT_NODE && !block.textContent.trim()) return;
      const cost = Math.max(block.textContent.length, 100);
      if (blocks && (blocks >= 7 || length + cost > 2800 || (block.nodeType === Node.ELEMENT_NODE && block.tagName === 'H1'))) {
        addPage(pages, page);
        page = newPage();
        length = 0;
        blocks = 0;
      }
      page.append(block);
      blocks++;
      length += cost;
    });
    if (blocks) addPage(pages, page);
    return pages;
  }

  function excelPages(buffer) {
    if (!window.XLSX) throw new Error('Excel parser missing');
    const XLSX = window.XLSX;
    const workbook = XLSX.read(buffer, { type: 'array', cellFormula: false, cellHTML: false, cellStyles: false });
    const pages = [];
    let cells = 0;
    workbook.SheetNames.forEach((name, index) => {
      // Do not preview hidden sheets.
      if (workbook.Workbook && workbook.Workbook.Sheets && workbook.Workbook.Sheets[index] && workbook.Workbook.Sheets[index].Hidden) return;
      const sheet = workbook.Sheets[name];
      if (!sheet || !sheet['!ref']) return;
      const range = XLSX.utils.decode_range(sheet['!ref']);
      const width = range.e.c - range.s.c + 1;
      const height = range.e.r - range.s.r + 1;
      cells += width * height;
      if (width > 100 || cells > 150000 || height < 1 || width < 1) throw new Error('Workbook is too large');
      for (let start = range.s.r; start <= range.e.r; start += 25) {
        const end = Math.min(start + 24, range.e.r);
        const page = newPage();
        const heading = document.createElement('h2');
        heading.textContent = name;
        page.append(heading);
        const scroll = document.createElement('div');
        scroll.className = 'flipbook-book-table-wrapper';
        scroll.tabIndex = 0;
        scroll.setAttribute('role', 'region');
        scroll.setAttribute('aria-label', Drupal.t('Spreadsheet table; scroll horizontally if needed'));
        const table = document.createElement('table');
        const caption = document.createElement('caption');
        caption.textContent = Drupal.t('Rows @start–@end', {'@start': start + 1, '@end': end + 1});
        table.append(caption);
        const header = table.createTHead().insertRow();
        const corner = document.createElement('th');
        corner.scope = 'col';
        corner.textContent = Drupal.t('Row');
        header.append(corner);
        for (let c = range.s.c; c <= range.e.c; c++) {
          const th = document.createElement('th');
          th.scope = 'col';
          th.textContent = XLSX.utils.encode_col(c);
          header.append(th);
        }
        const body = table.createTBody();
        for (let r = start; r <= end; r++) {
          const tr = body.insertRow();
          const th = document.createElement('th');
          th.scope = 'row';
          th.textContent = String(r + 1);
          tr.append(th);
          for (let c = range.s.c; c <= range.e.c; c++) {
            const cell = sheet[XLSX.utils.encode_cell({r, c})];
            // Plain text only; no formula execution or generated HTML.
            tr.insertCell().textContent = cell ? String(XLSX.utils.format_cell(cell)) : '';
          }
        }
        scroll.append(table);
        page.append(scroll);
        addPage(pages, page);
      }
    });
    return pages;
  }

  const controllers = new WeakMap();
  Drupal.behaviors.flipbookBook = {
    attach(context) {
      once('flipbook-book', '.flipbook-book[data-available="1"]', context).forEach(wrapper => {
        const stage = wrapper.querySelector('.flipbook-book-stage');
        const toolbar = wrapper.querySelector('.flipbook-book-toolbar');
        const status = wrapper.querySelector('.flipbook-book-status');
        const prev = wrapper.querySelector('.flipbook-book-prev');
        const next = wrapper.querySelector('.flipbook-book-next');
        const all = wrapper.querySelector('.flipbook-book-all');
        const controller = new AbortController();
        controllers.set(wrapper, controller);
        const options = { signal: controller.signal };
        let pages = [];
        let current = 0;
        let readAll = false;

        function display(direction) {
          stage.replaceChildren();
          if (readAll) {
            pages.forEach(page => {
              page.classList.remove('flip-next', 'flip-prev');
              stage.append(page);
            });
            status.textContent = Drupal.t('Showing all @total pages', {'@total': pages.length});
          }
          else {
            const page = pages[current];
            page.classList.remove('flip-next', 'flip-prev');
            stage.append(page);
            if (direction) page.classList.add(direction === 'next' ? 'flip-next' : 'flip-prev');
            status.textContent = Drupal.t('Page @current of @total', {'@current': current + 1, '@total': pages.length});
          }
          prev.disabled = readAll || current === 0;
          next.disabled = readAll || current === pages.length - 1;
          all.setAttribute('aria-pressed', String(readAll));
        }

        function turn(delta) {
          if (readAll || current + delta < 0 || current + delta >= pages.length) return;
          current += delta;
          display(delta > 0 ? 'next' : 'prev');
          // Keep keyboard focus available when the current button becomes disabled.
          if (delta > 0 && next.disabled && document.activeElement !== prev) prev.focus();
          if (delta < 0 && prev.disabled && document.activeElement !== next) next.focus();
        }
        prev.addEventListener('click', () => turn(-1), options);
        next.addEventListener('click', () => turn(1), options);
        all.addEventListener('click', () => {
          readAll = !readAll;
          display();
        }, options);
        toolbar.addEventListener('keydown', event => {
          if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || readAll) return;
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            turn(event.key === 'ArrowLeft' ? -1 : 1);
          }
        }, options);

        status.textContent = Drupal.t('Loading document…');
        fetch(wrapper.dataset.fileUrl, { credentials: 'same-origin', signal: controller.signal })
          .then(async response => {
            if (!response.ok) throw new Error('Download failed');
            if (Number(response.headers.get('content-length')) > LIMIT) throw new Error('Document too large');
            const buffer = await response.arrayBuffer();
            if (buffer.byteLength > LIMIT) throw new Error('Document too large');
            return wrapper.dataset.fileType === 'docx' ? wordPages(buffer) : excelPages(buffer);
          })
          .then(result => {
            if (controller.signal.aborted) return;
            pages = result;
            if (!pages.length) throw new Error('Empty document');
            toolbar.hidden = false;
            stage.hidden = false;
            display();
          })
          .catch(error => {
            if (controller.signal.aborted) return;
            status.textContent = Drupal.t('Preview could not be loaded. Please download the original document.');
            console.warn('Flipbook Book:', error.message);
          });
      });
    },
    detach(context, settings, trigger) {
      if (trigger === 'unload') {
        once.remove('flipbook-book', '.flipbook-book[data-available="1"]', context).forEach(wrapper => {
          if (controllers.has(wrapper)) controllers.get(wrapper).abort();
          controllers.delete(wrapper);
        });
      }
    }
  };
})(Drupal, once);
