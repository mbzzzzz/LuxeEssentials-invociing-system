const formatPKR = (amount) => {
    return new Intl.NumberFormat('en-PK', {
        style: 'currency',
        currency: 'PKR',
        minimumFractionDigits: 2
    }).format(amount);
};

let items = [];
function init() {
    // Generate a default invoice number
    document.getElementById('previewInvNum').innerText = "INV-" + Math.floor(100000 + Math.random() * 900000);
    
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
    const extraDeductionStr = document.getElementById('extraDeduction').value;
    const extraDeduction = parseFloat(extraDeductionStr) || 0;
    const safeDelivery = Math.max(0, delivery);
    const safeExtraDeduction = Math.max(0, extraDeduction);

    document.getElementById('previewSubtotal').innerText = formatPKR(subtotal);
    document.getElementById('previewDiscount').innerText = "- " + formatPKR(totalDiscount);
    document.getElementById('previewExtraDeduction').innerText = "- " + formatPKR(safeExtraDeduction);
    document.getElementById('previewDelivery').innerText = formatPKR(safeDelivery);

    const grandTotal = subtotal - totalDiscount - safeExtraDeduction + safeDelivery;
    document.getElementById('previewGrandTotal').innerText = formatPKR(Math.max(0, grandTotal));
}

function calculateTotal() {
    updatePreview();
}

function generatePDF() {
    const element = document.getElementById('invoice');
    const invNum = document.getElementById('previewInvNum').innerText;
    const hasValidItem = items.some(item => item.name && item.qty > 0 && item.price >= 0);
    if (!hasValidItem) {
        alert('Please add at least one invoice item before downloading the PDF.');
        return;
    }

    // Clone the invoice into an isolated container so viewport/panel offsets
    // from the live UI do not shift content in the exported PDF.
    const clone = element.cloneNode(true);
    clone.style.width = '210mm';
    clone.style.minHeight = '297mm';
    clone.style.height = '297mm';
    clone.style.margin = '0';
    clone.style.boxShadow = 'none';
    clone.style.position = 'static';
    clone.style.transform = 'none';

    const sandbox = document.createElement('div');
    sandbox.style.position = 'fixed';
    sandbox.style.left = '-10000px';
    sandbox.style.top = '0';
    sandbox.style.width = '210mm';
    sandbox.style.background = '#fff';
    sandbox.appendChild(clone);
    document.body.appendChild(sandbox);

    // Advanced html2pdf settings for sharp output
    const opt = {
      margin:       0,
      filename:     `LuxeEssentials_Invoice_${invNum}.pdf`,
      image:        { type: 'jpeg', quality: 1.0 },
      html2canvas:  { scale: 2, useCORS: true, allowTaint: true, backgroundColor: '#ffffff', logging: false, scrollY: 0 },
      jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak:    { mode: ['css', 'legacy'] }
    };

    const btn = document.querySelector('.generate-btn');
    btn.innerText = "Generating PDF...";
    btn.disabled = true;

    html2pdf().set(opt).from(clone).save().then(() => {
        btn.innerText = "Download Professional PDF";
        btn.disabled = false;
        sandbox.remove();
        console.log("PDF generated!");
    }).catch((err) => {
        console.error('PDF generation failed:', err);
        alert('PDF generation failed. Please check if logo.png exists and try again.');
        btn.innerText = "Download Professional PDF";
        btn.disabled = false;
        sandbox.remove();
    });
}

// Initial Call
init();
