const currency = new Intl.NumberFormat('es-VE', { style: 'currency', currency: 'USD' });
const dateTimeFormat = new Intl.DateTimeFormat('es-VE', { dateStyle: 'medium', timeStyle: 'short' });
const dateFormat = new Intl.DateTimeFormat('es-VE', { day: '2-digit', month: 'short' });
const STORAGE_KEY = 'sistema-control-ventas-data-v1';
const INITIAL_DATA = {
  users: [
    { id: 'USR-001', name: 'Fernando Rovero', age: 48 },
    { id: 'USR-002', name: 'Anhonier Saquera', age: 35 }
  ],
  products: [
    { id: 'PRD-001', name: 'Café de origen', description: 'Café tostado y molido, presentación de 500 g.', price: 12.5, stock: 24 },
    { id: 'PRD-002', name: 'Miel artesanal', description: 'Miel natural de producción local, frasco de 350 g.', price: 9.75, stock: 18 },
    { id: 'PRD-003', name: 'Té de hierbas', description: 'Mezcla de hierbas aromáticas, caja de 20 unidades.', price: 6.4, stock: 5 },
    { id: 'PRD-004', name: 'Chocolate oscuro', description: 'Chocolate artesanal con 70 % de cacao, tableta de 100 g.', price: 4.25, stock: 0 }
  ],
  sales: []
};
const state = { data: JSON.parse(JSON.stringify(INITIAL_DATA)), activeView: 'products' };

const elements = {
  nav: [...document.querySelectorAll('.nav-item')],
  views: [...document.querySelectorAll('.view-panel')],
  title: document.querySelector('#page-title'),
  description: document.querySelector('#page-description'),
  currentSection: document.querySelector('#current-section'),
  today: document.querySelector('#today-label'),
  users: document.querySelector('#users-list'),
  userCount: document.querySelector('#user-count'),
  kpiIncome: document.querySelector('#kpi-income'),
  kpiSales: document.querySelector('#kpi-sales'),
  kpiProducts: document.querySelector('#kpi-products'),
  kpiStock: document.querySelector('#kpi-stock-note'),
  productsTable: document.querySelector('#products-table'),
  productEmpty: document.querySelector('#products-empty'),
  productCount: document.querySelector('#product-count'),
  productSearch: document.querySelector('#product-search'),
  productDialog: document.querySelector('#product-dialog'),
  productForm: document.querySelector('#product-form'),
  productFormError: document.querySelector('#product-form-error'),
  productDialogTitle: document.querySelector('#product-dialog-title'),
  productDialogEyebrow: document.querySelector('#product-dialog-eyebrow'),
  saleForm: document.querySelector('#sale-form'),
  saleProduct: document.querySelector('#sale-product'),
  saleQuantity: document.querySelector('#sale-quantity'),
  saleStockHint: document.querySelector('#sale-stock-hint'),
  saleTotal: document.querySelector('#sale-total'),
  salesTable: document.querySelector('#sales-table'),
  salesEmpty: document.querySelector('#sales-empty'),
  incomeTable: document.querySelector('#income-table'),
  incomeEmpty: document.querySelector('#income-empty'),
  toastRegion: document.querySelector('#toast-region')
};

const viewCopy = {
  products: ['Productos', 'Controla tu inventario', 'Administra tus productos y mantén tus existencias al día.'],
  sales: ['Registro de ventas', 'Registra una nueva venta', 'Mantén tus operaciones y existencias sincronizadas.'],
  income: ['Ingresos', 'Tus ingresos, de un vistazo', 'Consulta el detalle y el total de las operaciones comerciales.'],
  stats: ['Estadísticas', 'Analiza tu rendimiento', 'Descubre las tendencias de venta y tus productos más populares.']
};

function money(value) {
  return currency.format(Number(value) || 0);
}

function safeText(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function validateData(data) {
  if (!data || !Array.isArray(data.users) || !Array.isArray(data.products) || !Array.isArray(data.sales)) {
    throw new Error('Los datos guardados no tienen el formato esperado.');
  }
  return data;
}

function saveData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    state.data = data;
    return true;
  } catch (error) {
    showToast(`No se pudieron guardar los cambios en este navegador: ${error.message}`, 'error');
    return false;
  }
}

function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast${type === 'error' ? ' error' : ''}`;
  toast.textContent = message;
  elements.toastRegion.append(toast);
  window.setTimeout(() => toast.remove(), 4200);
}

function getTotals() {
  const income = state.data.sales.reduce((sum, sale) => sum + Number(sale.total), 0);
  const units = state.data.sales.reduce((sum, sale) => sum + Number(sale.quantity), 0);
  const stock = state.data.products.reduce((sum, product) => sum + Number(product.stock), 0);
  return { income, units, stock };
}

function renderUsers() {
  elements.userCount.textContent = state.data.users.length;
  elements.users.innerHTML = state.data.users.map((user) => {
    const initials = user.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
    return `<div class="user-row"><span class="user-avatar">${safeText(initials)}</span><span class="user-details"><strong>${safeText(user.name)}</strong><span>${safeText(user.age)} años</span></span></div>`;
  }).join('');
}

function renderSummary() {
  const { income, units, stock } = getTotals();
  elements.kpiIncome.textContent = money(income);
  elements.kpiSales.textContent = state.data.sales.length;
  elements.kpiProducts.textContent = state.data.products.length;
  elements.kpiStock.textContent = `Unidades en inventario: ${stock}`;
  document.querySelector('#sales-total-count').textContent = state.data.sales.length;
  document.querySelector('#sales-total-income').textContent = money(income);
  document.querySelector('#income-total').textContent = money(income);
  document.querySelector('#income-count').textContent = `${state.data.sales.length} ${state.data.sales.length === 1 ? 'operación' : 'operaciones'}`;
  document.querySelector('#stats-sales').textContent = state.data.sales.length;
  document.querySelector('#stats-income').textContent = money(income);
  document.querySelector('#stats-units').textContent = units;
  renderUsers();
  renderProducts();
  renderSaleHistory();
  renderIncomeHistory();
  renderSaleOptions();
  renderStatistics();
}

function renderProducts() {
  const query = elements.productSearch.value.trim().toLocaleLowerCase('es');
  const products = state.data.products.filter((product) =>
    `${product.name} ${product.description}`.toLocaleLowerCase('es').includes(query)
  );
  elements.productCount.textContent = `${products.length} ${products.length === 1 ? 'producto' : 'productos'}`;
  elements.productsTable.innerHTML = products.map((product) => {
    const stockClass = product.stock === 0 ? 'out' : product.stock <= 5 ? 'low' : '';
    const stockLabel = product.stock === 0 ? 'Agotado' : product.stock <= 5 ? 'Stock bajo' : 'Disponible';
    const initial = product.name.trim().charAt(0).toUpperCase();
    return `<tr>
      <td><div class="product-cell"><span class="product-thumb">${safeText(initial)}</span><span><strong>${safeText(product.name)}</strong><small>ID ${safeText(product.id)}</small></span></div></td>
      <td class="description-cell">${safeText(product.description)}</td>
      <td class="price-cell">${money(product.price)}</td>
      <td>${product.stock} unidades</td>
      <td><span class="stock-badge ${stockClass}"><span aria-hidden="true">●</span>${stockLabel}</span></td>
      <td><div class="row-actions"><button class="icon-button" type="button" data-action="edit" data-id="${safeText(product.id)}" aria-label="Editar ${safeText(product.name)}" title="Editar">✎</button><button class="icon-button delete" type="button" data-action="delete" data-id="${safeText(product.id)}" aria-label="Eliminar ${safeText(product.name)}" title="Eliminar">⌫</button></div></td>
    </tr>`;
  }).join('');
  const noProducts = products.length === 0;
  elements.productEmpty.classList.toggle('hidden', !noProducts);
  elements.productsTable.closest('.table-scroll').classList.toggle('hidden', noProducts);
  elements.productEmpty.querySelector('strong').textContent = state.data.products.length === 0 ? 'No hay productos todavía' : 'No se encontraron productos';
  elements.productEmpty.querySelector('span:not(.empty-icon)').textContent = state.data.products.length === 0 ? 'Agrega tu primer producto para comenzar.' : 'Prueba con otro término de búsqueda.';
  document.querySelector('#empty-add-product').classList.toggle('hidden', state.data.products.length > 0);
}

function renderSaleOptions() {
  const previous = elements.saleProduct.value;
  const available = state.data.products.filter((product) => product.stock > 0);
  elements.saleProduct.innerHTML = '<option value="">Selecciona un producto</option>' + available.map((product) =>
    `<option value="${safeText(product.id)}">${safeText(product.name)} — ${money(product.price)} (${product.stock} disponibles)</option>`
  ).join('');
  if (available.some((product) => product.id === previous)) elements.saleProduct.value = previous;
  updateSaleTotal();
}

function formatSaleDate(date) {
  return dateTimeFormat.format(new Date(date));
}

function renderSaleHistory() {
  const sales = [...state.data.sales].reverse().slice(0, 8);
  elements.salesTable.innerHTML = sales.map((sale) => `<tr>
    <td><span class="sale-product-name">${safeText(sale.productName)}</span></td>
    <td>${safeText(formatSaleDate(sale.date))}</td>
    <td>${sale.quantity}</td><td>${money(sale.unitPrice)}</td>
    <td class="price-cell">${money(sale.total)}</td>
  </tr>`).join('');
  elements.salesEmpty.classList.toggle('hidden', sales.length > 0);
  elements.salesTable.closest('.table-scroll').classList.toggle('hidden', sales.length === 0);
}

function renderIncomeHistory() {
  const sales = [...state.data.sales].reverse();
  elements.incomeTable.innerHTML = sales.map((sale) => `<tr>
    <td><span class="sale-id">${safeText(sale.id)}</span></td>
    <td>${safeText(formatSaleDate(sale.date))}</td>
    <td><span class="sale-product-name">${safeText(sale.productName)}</span></td>
    <td>${sale.quantity}</td><td>${money(sale.unitPrice)}</td>
    <td class="price-cell">${money(sale.total)}</td>
  </tr>`).join('');
  elements.incomeEmpty.classList.toggle('hidden', sales.length > 0);
  elements.incomeTable.closest('.table-scroll').classList.toggle('hidden', sales.length === 0);
}

function renderStatistics() {
  renderSalesChart();
  const sold = new Map();
  state.data.sales.forEach((sale) => {
    const current = sold.get(sale.productName) || 0;
    sold.set(sale.productName, current + Number(sale.quantity));
  });
  const ranking = [...sold.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const container = document.querySelector('#top-products');
  if (ranking.length === 0) {
    container.innerHTML = '<div class="ranking-empty">Registra ventas para descubrir<br>tus productos más vendidos.</div>';
    return;
  }
  const max = ranking[0][1];
  container.innerHTML = ranking.map(([name, count], index) => `<div class="ranking-item">
    <span class="rank-number">${index + 1}</span><span class="rank-details"><strong>${safeText(name)}</strong><span class="rank-track"><span class="rank-fill" style="display:block;width:${Math.max(4, count / max * 100)}%"></span></span></span><span class="rank-count">${count} ${count === 1 ? 'ud.' : 'uds.'}</span>
  </div>`).join('');
}

function renderSalesChart() {
  const chart = document.querySelector('#sales-chart');
  const today = new Date();
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setHours(0, 0, 0, 0);
    date.setDate(today.getDate() - (6 - index));
    const total = state.data.sales.reduce((sum, sale) => {
      const saleDate = new Date(sale.date);
      return saleDate.toDateString() === date.toDateString() ? sum + Number(sale.total) : sum;
    }, 0);
    return { date, total, today: index === 6 };
  });
  const maximum = Math.max(...days.map((day) => day.total), 0);
  if (maximum === 0) {
    chart.innerHTML = '<div class="chart-empty">Las ventas de los últimos 7 días aparecerán aquí.</div>';
    chart.setAttribute('aria-label', 'No hay ventas registradas en los últimos siete días');
    return;
  }
  chart.setAttribute('aria-label', `Ingresos de los últimos siete días. Total: ${money(days.reduce((sum, day) => sum + day.total, 0))}`);
  chart.innerHTML = days.map(({ date, total, today: isToday }) => {
    const height = total ? Math.max(5, total / maximum * 100) : 3;
    return `<div class="chart-column" title="${safeText(dateFormat.format(date))}: ${money(total)}"><div class="chart-bar-track"><span class="chart-bar ${isToday ? 'today' : ''}" style="height:${height}%"></span></div><span class="chart-label">${safeText(new Intl.DateTimeFormat('es-VE', { weekday: 'short' }).format(date).replace('.', ''))}</span></div>`;
  }).join('');
}

function updateSaleTotal() {
  const product = state.data.products.find((item) => item.id === elements.saleProduct.value);
  const quantity = Number(elements.saleQuantity.value);
  elements.saleStockHint.textContent = product ? `${product.stock} unidades disponibles · ${money(product.price)} por unidad.` :
    state.data.products.some((item) => item.stock > 0) ? 'Elige un producto con existencias.' : 'No hay productos disponibles para vender.';
  elements.saleQuantity.max = product ? String(product.stock) : '';
  elements.saleTotal.textContent = money(product && Number.isInteger(quantity) && quantity > 0 ? product.price * quantity : 0);
}

function setView(view) {
  if (!viewCopy[view]) return;
  state.activeView = view;
  elements.nav.forEach((button) => {
    const active = button.dataset.view === view;
    button.classList.toggle('active', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  elements.views.forEach((panel) => panel.classList.toggle('hidden', panel.id !== `view-${view}`));
  const [section, title, description] = viewCopy[view];
  elements.currentSection.textContent = section;
  elements.title.textContent = title;
  elements.description.textContent = description;
}

function openProductDialog(product = null) {
  elements.productForm.reset();
  elements.productFormError.textContent = '';
  document.querySelector('#product-id').value = product?.id || '';
  document.querySelector('#product-name').value = product?.name || '';
  document.querySelector('#product-description').value = product?.description || '';
  document.querySelector('#product-price').value = product?.price ?? '';
  document.querySelector('#product-stock').value = product?.stock ?? '';
  elements.productDialogTitle.textContent = product ? 'Editar producto' : 'Agregar producto';
  elements.productDialogEyebrow.textContent = product ? 'ACTUALIZAR REGISTRO' : 'NUEVO REGISTRO';
  document.querySelector('#save-product').textContent = product ? 'Guardar cambios' : 'Guardar producto';
  elements.productDialog.showModal();
  document.querySelector('#product-name').focus();
}

function saveProduct(event) {
  event.preventDefault();
  elements.productFormError.textContent = '';
  const id = document.querySelector('#product-id').value;
  const product = {
    name: document.querySelector('#product-name').value.trim(),
    description: document.querySelector('#product-description').value.trim(),
    price: Number(document.querySelector('#product-price').value),
    stock: Number(document.querySelector('#product-stock').value)
  };
  if (!product.name || !product.description) {
    elements.productFormError.textContent = 'Completa el nombre y la descripción.';
    return;
  }
  if (!Number.isFinite(product.price) || product.price <= 0) {
    elements.productFormError.textContent = 'El precio debe ser mayor que cero.';
    return;
  }
  if (!Number.isInteger(product.stock) || product.stock < 0) {
    elements.productFormError.textContent = 'La cantidad debe ser un número entero igual o mayor que cero.';
    return;
  }
  const duplicate = state.data.products.some((item) =>
    item.id !== id && item.name.toLocaleLowerCase('es') === product.name.toLocaleLowerCase('es')
  );
  if (duplicate) {
    elements.productFormError.textContent = 'Ya existe un producto con ese nombre.';
    return;
  }

  const nextData = JSON.parse(JSON.stringify(state.data));
  if (id) {
    const index = nextData.products.findIndex((item) => item.id === id);
    if (index === -1) {
      elements.productFormError.textContent = 'El producto ya no existe.';
      return;
    }
    nextData.products[index] = { id, ...product };
  } else {
    nextData.products.push({ id: `PRD-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, ...product });
  }
  if (!saveData(nextData)) return;
  elements.productDialog.close();
  renderSummary();
  showToast(id ? 'Producto actualizado correctamente.' : 'Producto agregado correctamente.');
}

function confirmAction(title, message, actionLabel) {
  return new Promise((resolve) => {
    const dialog = document.querySelector('#confirm-dialog');
    document.querySelector('#confirm-title').textContent = title;
    document.querySelector('#confirm-message').textContent = message;
    document.querySelector('#confirm-action').textContent = actionLabel;
    const onClose = () => {
      dialog.removeEventListener('close', onClose);
      resolve(dialog.returnValue === 'confirm');
    };
    dialog.addEventListener('close', onClose);
    dialog.showModal();
  });
}

function handleProductAction(event) {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const product = state.data.products.find((item) => item.id === button.dataset.id);
  if (!product) return;
  if (button.dataset.action === 'edit') {
    openProductDialog(product);
    return;
  }
  confirmAction('Eliminar producto', `¿Seguro que deseas eliminar “${product.name}” del inventario? Las ventas registradas se conservarán.`, 'Eliminar')
    .then((confirmed) => {
      if (!confirmed) return;
      const nextData = JSON.parse(JSON.stringify(state.data));
      nextData.products = nextData.products.filter((item) => item.id !== product.id);
      if (!saveData(nextData)) return;
      renderSummary();
      showToast('Producto eliminado del inventario.');
    });
}

function registerSale(event) {
  event.preventDefault();
  const productId = elements.saleProduct.value;
  const quantity = Number(elements.saleQuantity.value);
  const product = state.data.products.find((item) => item.id === productId);
  if (!product) {
    showToast('Selecciona un producto disponible.', 'error');
    return;
  }
  if (!Number.isInteger(quantity) || quantity <= 0) {
    showToast('La cantidad debe ser un número entero mayor que cero.', 'error');
    elements.saleQuantity.focus();
    return;
  }
  if (quantity > product.stock) {
    showToast(`Stock insuficiente. Solo hay ${product.stock} unidades disponibles.`, 'error');
    return;
  }
  const nextData = JSON.parse(JSON.stringify(state.data));
  const soldProduct = nextData.products.find((item) => item.id === productId);
  if (!soldProduct || quantity > soldProduct.stock) {
    showToast('El inventario cambió o no hay existencias suficientes. Actualiza la cantidad.', 'error');
    return;
  }
  const total = Math.round((soldProduct.price * quantity + Number.EPSILON) * 100) / 100;
  nextData.sales.push({
    id: `VEN-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    productId: soldProduct.id,
    productName: soldProduct.name,
    quantity,
    unitPrice: soldProduct.price,
    total,
    date: new Date().toISOString()
  });
  soldProduct.stock -= quantity;
  if (!saveData(nextData)) return;
  elements.saleForm.reset();
  renderSummary();
  showToast('Venta registrada y existencias actualizadas.');
}

async function initialize() {
  elements.today.textContent = new Intl.DateTimeFormat('es-VE', { dateStyle: 'full' }).format(new Date());
  try {
    const savedData = localStorage.getItem(STORAGE_KEY);
    if (savedData) {
      try {
        state.data = validateData(JSON.parse(savedData));
      } catch (error) {
        localStorage.removeItem(STORAGE_KEY);
        showToast(`${error.message} Se cargarán los datos iniciales.`, 'error');
      }
    } else {
      try {
        const response = await fetch('./data.json');
        if (!response.ok) throw new Error(`No se pudo leer data.json (${response.status}).`);
        state.data = validateData(await response.json());
      } catch {
        state.data = JSON.parse(JSON.stringify(INITIAL_DATA));
      }
      saveData(state.data);
    }
    renderSummary();
    setView('products');
  } catch (error) {
    state.data = JSON.parse(JSON.stringify(INITIAL_DATA));
    renderSummary();
    setView('products');
    showToast(`Se cargaron los datos de inicio. ${error.message}`, 'error');
  }
}

elements.nav.forEach((button) => button.addEventListener('click', () => setView(button.dataset.view)));
document.querySelector('#add-product-button').addEventListener('click', () => openProductDialog());
document.querySelector('#empty-add-product').addEventListener('click', () => openProductDialog());
document.querySelector('#close-product-dialog').addEventListener('click', () => elements.productDialog.close());
document.querySelector('#cancel-product').addEventListener('click', () => elements.productDialog.close());
elements.productForm.addEventListener('submit', saveProduct);
elements.productsTable.addEventListener('click', handleProductAction);
elements.productSearch.addEventListener('input', renderProducts);
elements.saleProduct.addEventListener('change', updateSaleTotal);
elements.saleQuantity.addEventListener('input', updateSaleTotal);
elements.saleForm.addEventListener('submit', registerSale);
elements.productDialog.addEventListener('click', (event) => {
  if (event.target === elements.productDialog) elements.productDialog.close();
});

initialize();
