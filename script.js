const formatPKR = (amount) => {
    return new Intl.NumberFormat('en-PK', {
        style: 'currency',
        currency: 'PKR',
        minimumFractionDigits: 2
    }).format(amount);
};

let items = [];

const INV_COUNTER_KEY = 'luxe_invCounter';
const INV_START = 1000;

function getNextInvoiceNumber() {
    const last = parseInt(localStorage.getItem(INV_COUNTER_KEY) || String(INV_START), 10);
    return Number.isFinite(last) ? last + 1 : INV_START + 1;
}

function renderInvoiceNumber() {
    const n = getNextInvoiceNumber();
    document.getElementById('previewInvNum').innerText = "INV-" + String(n).padStart(6, '0');
    return n;
}

function commitInvoiceNumber(n) {
    localStorage.setItem(INV_COUNTER_KEY, String(n));
}

function applyLogoSources() {
    const src = typeof LOGO_DATA_URI !== 'undefined' ? LOGO_DATA_URI : 'logo.png';
    const ids = ['headerLogo', 'stampLogo'];
    ids.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.src = src;
    });
}

function init() {
    applyLogoSources();
    renderInvoiceNumber();

    // Set today's date
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('invDate').value = today;
    document.getElementById('previewDate').innerText = today;

    // Attach listeners to static inputs
    const bindings = {
        'custName': 'previewName',
        'custPhone': 'previewPhone',
        'custAddress': 'previewAddress',
        'invDate': 'previewDate'
    };

    for (const [inputId, previewId] of Object.entries(bindings)) {
        const input = document.getElementById(inputId);
        input.addEventListener('input', (e) => {
            const fallbackMap = {
                custName: 'Customer Name',
                custPhone: '+92 XXXXXXXXXX',
                custAddress: 'Customer Complete Address',
                invDate: today
            };
            document.getElementById(previewId).innerText = e.target.value || fallbackMap[inputId];
        });
    }

    // Add first empty item
    addItem();
}

function addItem() {
    const id = Date.now();
    items.push({ id, name: '', qty: 1, price: 0, discount: 0 });
    renderItemsForm();
    updatePreview();
}

function removeItem(id) {
    items = items.filter(i => i.id !== id);
    renderItemsForm();
    updatePreview();
}

function updateItem(id, field, value) {
    const item = items.find(i => i.id === id);
    if (item) {
        item[field] = field === 'name' ? value : parseFloat(value) || 0;
        if (field !== 'name') {
            item[field] = Math.max(0, item[field]);
        }
        updatePreview();
    }
}

function renderItemsForm() {
    const container = document.getElementById('items-container');
    container.innerHTML = '';
    
    items.forEach((item, index) => {
        const row = document.createElement('div');
        row.className = 'item-row';
        row.innerHTML = `
            <button class="remove-btn" onclick="removeItem(${item.id})">&times;</button>
            <div style="grid-column: span 4; font-weight: 600; font-size: 0.85rem; color: var(--gold); border-bottom: 1px solid var(--border-color); padding-bottom: 5px; margin-bottom: 5px;">Item ${index + 1}</div>
            
            <div style="grid-column: span 2;">
                <label>Item Description (Perfume)</label>
                <input type="text" placeholder="E.g. Tom Ford Oud Wood" value="${item.name}" oninput="updateItem(${item.id}, 'name', this.value)">
            </div>
            <div>
                <label>Qty</label>
                <input type="number" min="1" value="${item.qty}" oninput="updateItem(${item.id}, 'qty', this.value)">
            </div>
            <div>
                <label>Unit Price</label>
                <input type="number" min="0" value="${item.price}" oninput="updateItem(${item.id}, 'price', this.value)">
            </div>
            <div style="grid-column: span 3;"></div>
            <div>
                <label>Discount</label>
                <input type="number" min="0" value="${item.discount}" oninput="updateItem(${item.id}, 'discount', this.value)">
            </div>
        `;
        container.appendChild(row);
    });
}

function updatePreview() {
    const tbody = document.getElementById('preview-items-body');
    tbody.innerHTML = '';

    let subtotal = 0;
    let totalDiscount = 0;

    items.forEach(item => {
        if (!item.name && item.qty === 1 && item.price === 0) return; // skip fully empty rows

        const lineSubtotal = item.qty * item.price;
        const lineDiscount = Math.min(item.discount, lineSubtotal);
        const lineTotal = lineSubtotal - lineDiscount;
        subtotal += lineSubtotal;
        totalDiscount += lineDiscount;

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td class="col-desc">${item.name || '[Enter Item Description]'}</td>
            <td class="col-qty">${item.qty}</td>
            <td class="col-price">${formatPKR(item.price)}</td>
            <td class="col-disc">${formatPKR(lineDiscount)}</td>
            <td class="col-total">${formatPKR(Math.max(0, lineTotal))}</td>
        `;
        tbody.appendChild(tr);
    });

    const deliveryStr = document.getElementById('deliveryFee').value;
    const delivery = parseFloat(deliveryStr) || 0;
    const safeDelivery = Math.max(0, delivery);

    document.getElementById('previewSubtotal').innerText = formatPKR(subtotal);
    document.getElementById('previewDiscount').innerText = "- " + formatPKR(totalDiscount);
    document.getElementById('previewDelivery').innerText = formatPKR(safeDelivery);

    const grandTotal = subtotal - totalDiscount + safeDelivery;
    document.getElementById('previewGrandTotal').innerText = formatPKR(Math.max(0, grandTotal));
}

function calculateTotal() {
    updatePreview();
}

// Downloading is the primary path on every platform that supports it.
// navigator.share is deliberately NOT preferred: desktop Chrome reports
// canShare({files}) as true, which would turn a "Download" button into a
// share dialog and never write the file.
function saveBlob(blob, filename) {
    const a = document.createElement('a');

    if ('download' in a) {
        const url = URL.createObjectURL(blob);
        a.href = url;
        a.download = filename;
        a.rel = 'noopener';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
        return Promise.resolve();
    }

    // Only older WebViews land here, where <a download> does not exist.
    return shareBlob(blob, filename);
}

function shareBlob(blob, filename) {
    let file = null;
    if (typeof File !== 'undefined' && navigator.canShare) {
        try {
            file = new File([blob], filename, { type: 'application/pdf' });
        } catch (e) {
            file = null;
        }
    }

    if (file && navigator.canShare({ files: [file] })) {
        return navigator.share({ files: [file], title: filename })
            .catch((err) => {
                if (err && err.name === 'AbortError') return;
                window.open(URL.createObjectURL(blob), '_blank');
            });
    }

    window.open(URL.createObjectURL(blob), '_blank');
    return Promise.resolve();
}

function deliverPdf(worker, filename) {
    return worker.outputPdf('blob').then((blob) => saveBlob(blob, filename));
}

function generatePDF() {
    const element = document.getElementById('invoice');
    const hasValidItem = items.some(item => item.name && item.qty > 0 && item.price >= 0);
    if (!hasValidItem) {
        alert('Please add at least one invoice item before downloading the PDF.');
        return;
    }

    const issuedNumber = getNextInvoiceNumber();
    const invNum = "INV-" + String(issuedNumber).padStart(6, '0');
    document.getElementById('previewInvNum').innerText = invNum;

    // Clone the invoice into an isolated container so viewport/panel offsets
    // from the live UI do not shift content in the exported PDF.
    // A4 at 96dpi is 793.70 x 1122.52px. Work in whole floored pixels:
    // html2canvas rounds the canvas up, and an overflow of even 0.02mm
    // makes html2pdf emit a trailing blank page.
    const PAGE_W = 794;
    const PAGE_H = 1122;

    const clone = element.cloneNode(true);
    // Pins the A4 desktop layout so a PDF generated on a phone matches one
    // generated on desktop (see .pdf-render in styles.css).
    clone.classList.add('pdf-render');
    clone.style.width = PAGE_W + 'px';
    clone.style.margin = '0';
    clone.style.boxShadow = 'none';
    clone.style.position = 'static';
    clone.style.transform = 'none';

    const sandbox = document.createElement('div');
    sandbox.style.position = 'fixed';
    sandbox.style.left = '-10000px';
    sandbox.style.top = '0';
    sandbox.style.width = PAGE_W + 'px';
    sandbox.style.background = '#fff';
    sandbox.appendChild(clone);
    document.body.appendChild(sandbox);

    // Measure the real content height, then snap to a whole number of pages.
    // min-height must be cleared too, or the stylesheet's 297mm wins over
    // the height we set and reintroduces the fractional overflow.
    const inner = clone.querySelector('.invoice-inner');
    clone.style.minHeight = '0';
    clone.style.height = 'auto';
    if (inner) inner.style.minHeight = '0';

    const pageCount = Math.max(1, Math.ceil(clone.scrollHeight / PAGE_H));
    const totalH = pageCount * PAGE_H;

    clone.style.minHeight = totalH + 'px';
    clone.style.height = totalH + 'px';
    if (inner) inner.style.minHeight = (totalH - 8) + 'px'; // less the gold strip

    // Advanced html2pdf settings for sharp output
    const opt = {
      margin:       0,
      filename:     `LuxeEssentials_Invoice_${invNum}.pdf`,
      image:        { type: 'jpeg', quality: 1.0 },
      // Do not set width/height/windowWidth here: they make html2canvas
      // re-layout the document and crop from the document origin, which
      // clips the invoice because the sandbox sits at left:-10000px.
      // The clone's own pixel sizing is what keeps it to a single page.
      html2canvas:  {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        logging: false,
        scrollY: 0
      },
      jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak:    { mode: ['css', 'legacy'] }
    };

    const btn = document.querySelector('.generate-btn');
    btn.innerText = "Generating PDF...";
    btn.disabled = true;

    deliverPdf(html2pdf().set(opt).from(clone), opt.filename).then(() => {
        commitInvoiceNumber(issuedNumber);
        renderInvoiceNumber();
        btn.innerText = "Download Professional PDF";
        btn.disabled = false;
        sandbox.remove();
        console.log("PDF generated!");
    }).catch((err) => {
        console.error('PDF generation failed:', err);
        alert('PDF generation failed. Please try again.');
        btn.innerText = "Download Professional PDF";
        btn.disabled = false;
        sandbox.remove();
    });
}

// Initial Call
init();
