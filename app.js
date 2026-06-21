const DB_KEY = 'wbn_data_v2';
let db = {
    users: { username: 'admin', password: 'admin123', isFirstLogin: true },
    products: [],
    transactions: [],
    stocks: [],
    settings: { darkMode: false, shopName: 'Warung Buk Nila', shopLogo: '' }
};

let cart = [];
let salesChartInst = null;
let reportChartInst = null;

function initDB() {
    const data = localStorage.getItem(DB_KEY);
    if (data) {
        try {
            db = JSON.parse(data);
            // Sinkronisasi struktur jika menggunakan basis data lama
            if (!db.settings) db.settings = { darkMode: false, shopName: 'Warung Buk Nila', shopLogo: '' };
        } catch (e) {
            console.error("Gagal memuat database lokal, memakai struktur bawaan.", e);
        }
    }
    applySettings();
    updateBrandingDOM();
    checkAuth();
}

function saveDB() {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
}

function applySettings() {
    if (db.settings.darkMode) document.body.classList.add('dark-mode');
    else document.body.classList.remove('dark-mode');
}

function updateBrandingDOM() {
    const name = db.settings.shopName || 'Warung Buk Nila';
    const logo = db.settings.shopLogo || '';

    document.getElementById('header-shop-name').innerText = name;
    document.getElementById('side-name').innerText = name;

    const logoElements = ['header-logo', 'side-logo'];
    logoElements.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            if (logo) {
                el.src = logo;
                el.style.display = 'block';
            } else {
                el.style.display = 'none';
            }
        }
    });
}

function checkAuth() {
    const loggedIn = sessionStorage.getItem('wbn_logged_in');
    if (loggedIn) {
        document.getElementById('login-page').classList.remove('active');
        document.getElementById('main-layout').classList.add('active');
        navigate('dashboard');
        if (db.users.isFirstLogin) {
            alert("⚠️ Perhatian Keamanan: Harap segera ganti password default 'admin123' Anda di menu Pengaturan!");
        }
    } else {
        document.getElementById('login-page').classList.add('active');
        document.getElementById('main-layout').classList.remove('active');
    }
}

document.getElementById('login-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const u = document.getElementById('login-username').value.trim();
    const p = document.getElementById('login-password').value;
    if (u === db.users.username && p === db.users.password) {
        sessionStorage.setItem('wbn_logged_in', 'true');
        checkAuth();
    } else {
        alert("Username atau password salah!");
    }
});

function logout() {
    sessionStorage.removeItem('wbn_logged_in');
    checkAuth();
}

function navigate(view) {
    document.querySelectorAll('.page-view').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.bottom-nav-item').forEach(el => el.classList.remove('active'));

    const targetPage = document.getElementById(`view-${view}`);
    if (targetPage) targetPage.classList.add('active');

    // Set active class on desktop sidebar
    const sideItem = document.querySelector(`.nav-item[data-target="${view}"]`);
    if (sideItem) sideItem.classList.add('active');

    if (view === 'dashboard') loadDashboard();
    if (view === 'products') loadProducts();
    if (view === 'pos') loadPOS();
    if (view === 'transactions') loadTransactions();
    if (view === 'stock') loadStocks();
    if (view === 'reports') loadReports();
}

function formatRupiah(num) {
    return 'Rp ' + (num || 0).toLocaleString('id-ID');
}

function showModal(id) { document.getElementById(id).classList.add('active'); }
function closeModal(id) { document.getElementById(id).classList.remove('active'); }

function toggleStockFields() {
    const manage = document.getElementById('prod-manage-stock').value === 'true';
    document.getElementById('stock-fields').style.display = manage ? 'block' : 'none';
}

function openAddProductModal() {
    document.getElementById('product-modal-title').innerText = "Tambah Produk Baru";
    document.getElementById('product-form').reset();
    document.getElementById('prod-id').value = '';
    document.getElementById('product-img-preview').innerHTML = '';
    toggleStockFields();
    showModal('product-modal');
}

// FUNGSI UTAMA MANAJEMEN PRODUK (TAMBAH & EDIT)
document.getElementById('product-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('prod-id').value;
    const name = document.getElementById('prod-name').value.trim();
    const cat = document.getElementById('prod-category').value;
    const cost = parseInt(document.getElementById('prod-cost').value) || 0;
    const price = parseInt(document.getElementById('prod-price').value) || 0;
    const manageStock = document.getElementById('prod-manage-stock').value === 'true';
    const stock = manageStock ? (parseInt(document.getElementById('prod-stock').value) || 0) : null;
    const minStock = manageStock ? (parseInt(document.getElementById('prod-min-stock').value) || 0) : null;
    const fileInput = document.getElementById('prod-image');

    if (price < cost) {
        alert("⚠️ Validasi Error: Harga jual tidak boleh lebih rendah dari harga modal!");
        return;
    }

    const execSave = (imgData) => {
        if (id) {
            // PROSES EDIT PRODUK
            const idx = db.products.findIndex(p => p.id === id);
            if (idx > -1) {
                const oldProd = db.products[idx];
                db.products[idx] = {
                    id, name, cat, cost, price, manageStock,
                    stock: manageStock ? stock : null,
                    minStock: manageStock ? minStock : null,
                    sold: oldProd.sold || 0,
                    image: imgData ? imgData : oldProd.image
                };
            }
        } else {
            // PROSES PRODUK BARU
            const newId = Date.now().toString();
            db.products.push({
                id: newId, name, cat, cost, price, manageStock, stock, minStock, sold: 0, image: imgData || ''
            });
            if (manageStock && stock > 0) {
                db.stocks.push({
                    date: new Date().toISOString().split('T')[0],
                    time: new Date().toTimeString().split(' ')[0],
                    name, type: 'Masuk', qty: stock, note: 'Stok awal produk baru'
                });
            }
        }
        saveDB();
        closeModal('product-modal');
        loadProducts();
    };

    if (fileInput.files && fileInput.files[0]) {
        const reader = new FileReader();
        reader.onload = function (evt) { execSave(evt.target.result); };
        reader.readAsDataURL(fileInput.files[0]);
    } else {
        execSave(null);
    }
});

function editProduct(id) {
    const p = db.products.find(prod => prod.id === id);
    if (!p) return;

    document.getElementById('product-modal-title').innerText = "Edit Data Produk";
    document.getElementById('prod-id').value = p.id;
    document.getElementById('prod-name').value = p.name;
    document.getElementById('prod-category').value = p.cat;
    document.getElementById('prod-cost').value = p.cost;
    document.getElementById('prod-price').value = p.price;
    document.getElementById('prod-manage-stock').value = p.manageStock.toString();
    toggleStockFields();

    if (p.manageStock) {
        document.getElementById('prod-stock').value = p.stock;
        document.getElementById('prod-min-stock').value = p.minStock;
    }

    const previewContainer = document.getElementById('product-img-preview');
    if (p.image) {
        previewContainer.innerHTML = `<img src="${p.image}" style="width:80px; height:80px; object-fit:cover; border-radius:8px;"> <p style="font-size:0.8rem; color:var(--text-muted);">Biarkan kosong jika tidak ingin mengubah gambar lama</p>`;
    } else {
        previewContainer.innerHTML = '';
    }

    showModal('product-modal');
}

function deleteProduct(id) {
    if (confirm("Apakah Anda yakin ingin menghapus permanen produk ini?")) {
        db.products = db.products.filter(p => p.id !== id);
        saveDB();
        loadProducts();
    }
}

function loadProducts(search = '') {
    const tbody = document.getElementById('product-table-body');
    tbody.innerHTML = '';
    const filtered = db.products.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));

    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="empty-state">Tidak ada data produk ditemukan.</td></tr>`;
        return;
    }

    filtered.forEach(p => {
        const tr = document.createElement('tr');
        const imgTag = p.image ? `<img src="${p.image}" style="width:44px; height:44px; object-fit:cover; border-radius:6px;">` : '❌';
        tr.innerHTML = `
            <td>${imgTag}</td>
            <td><strong>${p.name}</strong></td>
            <td>${p.cat}</td>
            <td>${formatRupiah(p.cost)}</td>
            <td>${formatRupiah(p.price)}</td>
            <td>${p.manageStock ? (p.stock <= p.minStock ? `<span style="color:var(--danger); font-weight:bold;">${p.stock} (Kritis)</span>` : p.stock) : 'N/A'}</td>
            <td>
                <button onclick="editProduct('${p.id}')" class="btn btn-primary btn-sm mr-1">Edit</button>
                <button onclick="deleteProduct('${p.id}')" class="btn btn-danger btn-sm">Hapus</button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}
document.getElementById('product-search').addEventListener('input', (e) => loadProducts(e.target.value));

// SEKSI HALAMAN KASIR (POS)
function loadPOS(search = '') {
    const grid = document.getElementById('pos-grid');
    const favGrid = document.getElementById('pos-favorites');
    grid.innerHTML = ''; favGrid.innerHTML = '';

    const filteredProducts = db.products.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));

    if (db.products.length === 0) {
        grid.innerHTML = `<div class="empty-state" style="grid-column: 1/-1;">Belum ada produk. Sila tambah di menu Produk.</div>`;
        return;
    }

    const renderCard = (p, container) => {
        const div = document.createElement('div');
        div.className = 'product-card';
        const imgTag = p.image ? `<img src="${p.image}" class="product-img">` : `<div class="product-img" style="display:flex; align-items:center; justify-content:center; background:#ccc; color:#666;">No Img</div>`;
        div.innerHTML = `
            ${imgTag}
            <h4>${p.name}</h4>
            <p style="color:var(--primary); font-weight:bold; margin-top:4px;">${formatRupiah(p.price)}</p>
            ${p.manageStock ? `<small style="color:var(--text-muted);">Stok: ${p.stock}</small>` : `<small style="color:var(--text-muted);">Stok: ∞</small>`}
        `;
        div.onclick = () => addToCart(p);
        container.appendChild(div);
    };

    // Urutkan Quick Sale berdasarkan penjualan terlaris
    const quickSales = [...db.products].sort((a, b) => (b.sold || 0) - (a.sold || 0)).slice(0, 3);
    quickSales.forEach(p => renderCard(p, favGrid));

    filteredProducts.forEach(p => renderCard(p, grid));
    populateStockSelectionModals();
}
document.getElementById('pos-search').addEventListener('input', (e) => loadPOS(e.target.value));

function addToCart(p) {
    if (p.manageStock && p.stock <= 0) {
        alert("⚠️ Transaksi Ditolak: Stok barang sudah habis!");
        return;
    }
    const existing = cart.find(item => item.id === p.id);
    if (existing) {
        if (p.manageStock && existing.qty >= p.stock) {
            alert("⚠️ Stok yang tersedia tidak mencukupi permintaan!");
            return;
        }
        existing.qty++;
    } else {
        cart.push({ ...p, qty: 1 });
    }
    renderCart();
}

function updateCartQty(id, delta) {
    const item = cart.find(i => i.id === id);
    if (!item) return;
    const p = db.products.find(prod => prod.id === id);

    if (delta > 0 && p.manageStock && item.qty >= p.stock) {
        alert("⚠️ Batas stok kritis maksimum tercapai!");
        return;
    }
    item.qty += delta;
    if (item.qty <= 0) cart = cart.filter(i => i.id !== id);
    renderCart();
}

function removeCartItem(id) {
    cart = cart.filter(i => i.id !== id);
    renderCart();
}

function clearCart() {
    cart = [];
    renderCart();
}

function renderCart() {
    const container = document.getElementById('cart-items');
    container.innerHTML = '';

    if (cart.length === 0) {
        container.innerHTML = `<div class="empty-state">Keranjang belanja kosong.</div>`;
        document.getElementById('cart-subtotal').innerText = 'Rp 0';
        document.getElementById('cart-total').innerText = 'Rp 0';
        document.getElementById('cart-change').innerText = 'Rp 0';
        return;
    }

    let total = 0;
    cart.forEach(item => {
        const sub = item.price * item.qty;
        total += sub;
        const div = document.createElement('div');
        div.className = 'cart-item';
        div.innerHTML = `
            <div>
                <strong>${item.name}</strong><br>
                <small class="text-muted">${formatRupiah(item.price)} x ${item.qty}</small>
            </div>
            <div class="cart-controls">
                <button onclick="updateCartQty('${item.id}', -1)">-</button>
                <span style="font-weight:bold; min-width:20px; text-align:center;">${item.qty}</span>
                <button onclick="updateCartQty('${item.id}', 1)">+</button>
                <button onclick="removeCartItem('${item.id}')" style="background:var(--danger); font-size:0.8rem;">X</button>
            </div>
        `;
        container.appendChild(div);
    });

    document.getElementById('cart-subtotal').innerText = formatRupiah(total);
    document.getElementById('cart-total').innerText = formatRupiah(total);

    const cashInput = parseInt(document.getElementById('cart-cash').value) || 0;
    const change = cashInput - total;
    document.getElementById('cart-change').innerText = change >= 0 ? formatRupiah(change) : 'Uang Kurang';
}

document.getElementById('cart-cash').addEventListener('input', () => {
    const total = cart.reduce((s, i) => s + (i.price * i.qty), 0);
    const cash = parseInt(document.getElementById('cart-cash').value) || 0;
    const change = cash - total;
    document.getElementById('cart-change').innerText = change >= 0 ? formatRupiah(change) : 'Uang Kurang';
});

function processPayment() {
    if (cart.length === 0) return alert("Keranjang masih kosong!");
    const total = cart.reduce((s, i) => s + (i.price * i.qty), 0);
    const profit = cart.reduce((s, i) => s + ((i.price - i.cost) * i.qty), 0);
    const cash = parseInt(document.getElementById('cart-cash').value) || 0;

    if (cash < total) return alert("Pembayaran gagal. Nominal uang tunai pelanggan kurang!");

    const now = new Date();
    const dateStr = now.toISOString().split('T')[0].replace(/-/g, '');
    const countToday = db.transactions.filter(t => t.date === now.toISOString().split('T')[0]).length + 1;
    const trxId = `WBN-${dateStr}-${countToday.toString().padStart(3, '0')}`;

    // Validasi stok ulang sesaat sebelum simpan cetak nota
    for (let item of cart) {
        const target = db.products.find(p => p.id === item.id);
        if (target && target.manageStock && target.stock < item.qty) {
            alert(`Gagal! Stok ${target.name} mendadak tidak mencukupi.`);
            return;
        }
    }

    // Eksekusi mutasi stok otomatis
    cart.forEach(item => {
        const pIdx = db.products.findIndex(p => p.id === item.id);
        if (pIdx > -1) {
            db.products[pIdx].sold = (db.products[pIdx].sold || 0) + item.qty;
            if (db.products[pIdx].manageStock) {
                db.products[pIdx].stock -= item.qty;
                db.stocks.push({
                    date: now.toISOString().split('T')[0],
                    time: now.toTimeString().split(' ')[0],
                    name: item.name, type: 'Keluar', qty: item.qty, note: `Penjualan Kasir ${trxId}`
                });
            }
        }
    });

    db.transactions.push({
        id: trxId,
        date: now.toISOString().split('T')[0],
        time: now.toTimeString().split(' ')[0],
        items: cart, total, profit
    });

    saveDB();
    alert(`Transaksi Berhasil Disimpan!\nNomor: ${trxId}\nKembalian: ${formatRupiah(cash - total)}`);
    cart = [];
    document.getElementById('cart-cash').value = '';
    renderCart();
    loadPOS();
}

// SEKSI MANAJEMEN MUTASI STOK BARANG
function populateStockSelectionModals() {
    const inSelect = document.getElementById('stock-in-product');
    const outSelect = document.getElementById('stock-out-product');
    inSelect.innerHTML = ''; outSelect.innerHTML = '';

    const stockManagedProds = db.products.filter(p => p.manageStock === true);
    if (stockManagedProds.length === 0) {
        const opt = `<option value="">Tidak ada produk dengan Kelola Stok = Ya</option>`;
        inSelect.innerHTML = opt; outSelect.innerHTML = opt;
        return;
    }

    stockManagedProds.forEach(p => {
        const opt = `<option value="${p.id}">${p.name} (Sisa: ${p.stock})</option>`;
        inSelect.innerHTML += opt;
        outSelect.innerHTML += opt;
    });
}

function handleStockMutate(e, type) {
    e.preventDefault();
    const pid = document.getElementById(type === 'Masuk' ? 'stock-in-product' : 'stock-out-product').value;
    const qty = parseInt(document.getElementById(type === 'Masuk' ? 'stock-in-qty' : 'stock-out-qty').value) || 0;
    const note = document.getElementById(type === 'Masuk' ? 'stock-in-note' : 'stock-out-note').value.trim();

    if (!pid) return alert("Pilih produk terlebih dahulu!");

    const pIdx = db.products.findIndex(p => p.id === pid);
    if (pIdx > -1) {
        const prod = db.products[pIdx];
        if (type === 'Keluar' && prod.stock < qty) {
            alert(`⚠️ Transaksi Batal: Jumlah pengurangan melebihi kapasitas stok saat ini (${prod.stock})!`);
            return;
        }

        if (type === 'Masuk') prod.stock += qty;
        else prod.stock -= qty;

        db.stocks.push({
            date: new Date().toISOString().split('T')[0],
            time: new Date().toTimeString().split(' ')[0],
            name: prod.name, type: type, qty: qty, note: note || `Manual Stock ${type}`
        });

        saveDB();
        closeModal(type === 'Masuk' ? 'stock-in-modal' : 'stock-out-modal');
        document.getElementById(type === 'Masuk' ? 'stock-in-form' : 'stock-out-form').reset();
        loadStocks();
        alert(`Stok produk ${prod.name} berhasil diperbarui!`);
    }
}

function loadStocks() {
    const tbody = document.getElementById('stock-table-body');
    tbody.innerHTML = '';

    if (db.stocks.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="empty-state">Belum ada riwayat masuk/keluar barang.</td></tr>`;
        return;
    }

    [...db.stocks].reverse().forEach(s => {
        const tr = document.createElement('tr');
        const badgeColor = s.type === 'Masuk' ? 'var(--success)' : 'var(--danger)';
        tr.innerHTML = `
            <td>${s.date} ${s.time || ''}</td>
            <td><strong>${s.name}</strong></td>
            <td><span style="color:${badgeColor}; font-weight:bold;">${s.type}</span></td>
            <td>${s.qty}</td>
            <td>${s.note || '-'}</td>
        `;
        tbody.appendChild(tr);
    });
}

// RIWAYAT TRANSAKSI DAN DETAIL MODAL
function loadTransactions() {
    const tbody = document.getElementById('trx-table-body');
    const filterDate = document.getElementById('trx-filter-date').value;
    tbody.innerHTML = '';

    let records = [...db.transactions].reverse();
    if (filterDate) records = records.filter(t => t.date === filterDate);

    if (records.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="empty-state">Tidak ada transaksi ditemukan.</td></tr>`;
        return;
    }

    records.forEach(t => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>${t.id}</strong></td>
            <td>${t.date}</td>
            <td>${t.time}</td>
            <td>${formatRupiah(t.total)}</td>
            <td>${formatRupiah(t.profit)}</td>
            <td><button onclick="viewTransactionDetail('${t.id}')" class="btn btn-secondary btn-sm">Detail</button></td>
        `;
        tbody.appendChild(tr);
    });
}

function viewTransactionDetail(id) {
    const t = db.transactions.find(item => item.id === id);
    if (!t) return;

    const container = document.getElementById('trx-detail-content');
    let itemsHTML = `<table class="table" style="font-size:0.85rem;">
        <thead><tr><th>Nama Barang</th><th>Harga</th><th>Qty</th><th>Subtotal</th></tr></thead><tbody>`;

    t.items.forEach(i => {
        itemsHTML += `<tr><td>${i.name}</td><td>${formatRupiah(i.price)}</td><td>${i.qty}</td><td>${formatRupiah(i.price * i.qty)}</td></tr>`;
    });
    itemsHTML += `</tbody></table>`;

    container.innerHTML = `
        <p><strong>No. Transaksi:</strong> ${t.id}</p>
        <p><strong>Waktu:</strong> ${t.date} | ${t.time}</p>
        <hr style="margin:0.5rem 0; border-color:var(--border);">
        ${itemsHTML}
        <hr style="margin:0.5rem 0; border-color:var(--border);">
        <p class="flex-between"><span>Total Omset:</span><strong>${formatRupiah(t.total)}</strong></p>
        <p class="flex-between" style="color:var(--success)"><span>Keuntungan Bersih:</span><strong>${formatRupiah(t.profit)}</strong></p>
    `;
    showModal('trx-detail-modal');
}

// MANAGEMENT DASHBOARD ANALITIK UPGRADE
function loadDashboard() {
    const today = new Date().toISOString().split('T')[0];

    // Perhitungan rentang waktu analitis
    const todayTrxs = db.transactions.filter(t => t.date === today);
    const daySales = todayTrxs.reduce((s, t) => s + t.total, 0);
    const dayProfit = todayTrxs.reduce((s, t) => s + t.profit, 0);

    const oneWeekAgo = new Date(); oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
    const weeklyTrxs = db.transactions.filter(t => new Date(t.date) >= oneWeekAgo);
    const weekSales = weeklyTrxs.reduce((s, t) => s + t.total, 0);

    const oneMonthAgo = new Date(); oneMonthAgo.setDate(oneMonthAgo.getDate() - 30);
    const monthlyTrxs = db.transactions.filter(t => new Date(t.date) >= oneMonthAgo);
    const monthSales = monthlyTrxs.reduce((s, t) => s + t.total, 0);

    document.getElementById('dash-sales').innerText = formatRupiah(daySales);
    document.getElementById('dash-trx').innerText = todayTrxs.length;
    document.getElementById('dash-profit').innerText = formatRupiah(dayProfit);
    document.getElementById('dash-qty-prod').innerText = db.products.length;
    document.getElementById('dash-weekly-sales').innerText = formatRupiah(weekSales);
    document.getElementById('dash-monthly-sales').innerText = formatRupiah(monthSales);

    // Produk Terlaris
    const sortedBest = [...db.products].sort((a, b) => (b.sold || 0) - (a.sold || 0));
    document.getElementById('dash-best').innerText = sortedBest[0] && sortedBest[0].sold > 0 ? `${sortedBest[0].name} (${sortedBest[0].sold} Terjual)` : 'Belum ada';

    // Produk Paling Menguntungkan
    const sortedProfitable = [...db.products].sort((a, b) => {
        const profitA = (a.sold || 0) * (a.price - a.cost);
        const profitB = (b.sold || 0) * (b.price - b.cost);
        return profitB - profitA;
    });
    const topProfitProd = sortedProfitable[0];
    const topProfitVal = topProfitProd ? (topProfitProd.sold || 0) * (topProfitProd.price - topProfitProd.cost) : 0;
    document.getElementById('dash-most-profitable').innerText = topProfitVal > 0 ? `${topProfitProd.name} (+${formatRupiah(topProfitVal)})` : 'Belum ada';

    // Indikator Peringatan Stok
    const lowStockList = document.getElementById('dash-low-stock');
    lowStockList.innerHTML = '';
    const criticalProducts = db.products.filter(p => p.manageStock && p.stock <= p.minStock);

    if (criticalProducts.length === 0) {
        lowStockList.innerHTML = `<li style="color:var(--success)">✅ Semua kondisi stok barang aman terkendali.</li>`;
    } else {
        criticalProducts.forEach(p => {
            const statusLabel = p.stock === 0 ? 'HABIS TOTAL' : 'Menis/Kritis';
            lowStockList.innerHTML += `<li>⚠️ Produk [${p.name}] - Tersisa: ${p.stock} Qty (${statusLabel})</li>`;
        });
    }

    renderSalesChart();
}

function renderSalesChart() {
    const ctx = document.getElementById('salesChart');
    if (!ctx) return;
    if (salesChartInst) salesChartInst.destroy();

    // Ambil data 7 hari terakhir
    const labels = [];
    const datasetOmset = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date(); d.setDate(d.getDate() - i);
        const dStr = d.toISOString().split('T')[0];
        labels.push(dStr);
        const totalDay = db.transactions.filter(t => t.date === dStr).reduce((s, t) => s + t.total, 0);
        datasetOmset.push(totalDay);
    }

    salesChartInst = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{ label: 'Grafik Tren Omset 7 Hari Terakhir', data: datasetOmset, borderColor: '#10b981', tension: 0.2, fill: false }]
        },
        options: { responsive: true, scales: { y: { beginAtZero: true } } }
    });
}

// SEKSI LAPORAN DAN GRAFIK AKURAT
function loadReports() {
    const ctx = document.getElementById('reportChart');
    if (!ctx) return;
    if (reportChartInst) reportChartInst.destroy();

    // Agregasi Laporan 30 Hari Terakhir
    const labels = [];
    const dataOmset = [];
    const dataProfit = [];

    for (let i = 29; i >= 0; i--) {
        const d = new Date(); d.setDate(d.getDate() - i);
        const dStr = d.toISOString().split('T')[0];
        labels.push(dStr.substring(5)); // Format MM-DD

        const filterTrx = db.transactions.filter(t => t.date === dStr);
        dataOmset.push(filterTrx.reduce((s, t) => s + t.total, 0));
        dataProfit.push(filterTrx.reduce((s, t) => s + t.profit, 0));
    }

    reportChartInst = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                { label: 'Total Omset Kontan', data: dataOmset, backgroundColor: '#10b981' },
                { label: 'Keuntungan Bersih', data: dataProfit, backgroundColor: '#3b82f6' }
            ]
        },
        options: { responsive: true, scales: { y: { beginAtZero: true } } }
    });
}

// IMPLEMENTASI BRANDING IDENTITAS WARUNG
function saveShopSettings() {
    const nameInput = document.getElementById('set-shop-name').value.trim();
    const logoFile = document.getElementById('set-shop-logo').files[0];

    if (!nameInput) return alert("Nama toko tidak boleh kosong!");
    db.settings.shopName = nameInput;

    if (logoFile) {
        const reader = new FileReader();
        reader.onload = function (e) {
            db.settings.shopLogo = e.target.result;
            saveDB();
            updateBrandingDOM();
            alert("Identitas Nama & Logo Warung berhasil diperbarui!");
        };
        reader.readAsDataURL(logoFile);
    } else {
        saveDB();
        updateBrandingDOM();
        alert("Identitas Nama Warung berhasil diperbarui!");
    }
}

function changeCredentials() {
    const u = document.getElementById('set-user').value.trim();
    const p = document.getElementById('set-pass').value.trim();
    if (u && p) {
        if (p.length < 6) return alert("Kata sandi baru minimal harus terdiri dari 6 karakter!");
        db.users.username = u;
        db.users.password = p;
        db.users.isFirstLogin = false;
        saveDB();
        alert("Kredensial akun diubah dengan sukses. Sistem meminta masuk ulang!");
        logout();
    } else {
        alert("Harap isi kolom username dan password baru!");
    }
}

function toggleDarkMode() {
    db.settings.darkMode = !db.settings.darkMode;
    saveDB();
    applySettings();
}

// INTEGRASI SISTEM BACKUP & RESTORE DENGAN VALIDASI STRUKTUR KETAT
function backupData() {
    const fileString = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(db));
    const dlAnchor = document.createElement('a');
    dlAnchor.setAttribute("href", fileString);
    const dStr = new Date().toISOString().split('T')[0];
    dlAnchor.setAttribute("download", `WarungBukNila_Backup_${dStr}.json`);
    dlAnchor.click();
}

function restoreData() {
    const fileInput = document.getElementById('restore-file');
    const file = fileInput.files[0];
    if (!file) return alert("Pilihlah berkas file JSON eksternal terlebih dahulu!");

    if (!confirm("⚠️ Peringatan: Proses restore ini akan menimpa seluruh data lama aplikasi saat ini. Lanjutkan?")) return;

    const reader = new FileReader();
    reader.onload = function (e) {
        try {
            const uploadedData = JSON.parse(e.target.result);

            // Validasi Integritas Struktur Skema JSON
            if (uploadedData.users && Array.isArray(uploadedData.products) && Array.isArray(uploadedData.transactions) && Array.isArray(uploadedData.stocks)) {
                db = uploadedData;
                saveDB();
                alert("🎉 Selamat! Semua data sistem berhasil dipulihkan secara aman.");
                location.reload();
            } else {
                alert("❌ Restore Gagal: Struktur skema data berkas JSON tidak valid atau korup!");
            }
        } catch (err) {
            alert("❌ Restore Gagal: Dokumen tersebut bukan merupakan file JSON terenkripsi yang benar!");
        }
    };
    reader.readAsText(file);
}

// EXPORT EXCEL ADVANCED (MENGGUNAKAN SHEETJS)
function exportExcel() {
    const wb = XLSX.utils.book_new();

    const productData = db.products.map(p => ({
        "Nama Produk": p.name, "Kategori": p.cat, "Harga Modal": p.cost, "Harga Jual": p.price, "Stok Saat Ini": p.manageStock ? p.stock : 'Tanpa Stok', "Total Terjual": p.sold || 0
    }));
    const trxData = db.transactions.map(t => ({
        "ID Transaksi": t.id, "Tanggal": t.date, "Waktu Keluar": t.time, "Total Omset": t.total, "Keuntungan Bersih": t.profit
    }));
    const stockData = db.stocks.map(s => ({
        "Tanggal": s.date, "Waktu": s.time, "Nama Produk": s.name, "Jenis Mutasi": s.type, "Kuantitas": s.qty, "Keterangan": s.note
    }));

    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(productData), "Daftar Produk");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(trxData), "Riwayat Transaksi");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(stockData), "Mutasi Log Stok");

    const now = new Date();
    XLSX.writeFile(wb, `Laporan_WarungBukNila_${now.getMonth() + 1}_${now.getFullYear()}.xlsx`);
}

window.onload = initDB;