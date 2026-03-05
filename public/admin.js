// admin.js - Логика админ-панели

const tg = window.Telegram.WebApp;
tg.ready();
tg.expand();

let currentUser = tg.initDataUnsafe.user || {};
let isAdmin = false;

// Проверка прав администратора
async function checkAdmin() {
    try {
        const response = await fetch('/api/check-admin', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ userId: currentUser.id })
        });

        const data = await response.json();
        isAdmin = data.isAdmin;

        if (!isAdmin) {
            showToast('У вас нет прав доступа к админ-панели', 'error');
            setTimeout(() => {
                window.location.href = '/';
            }, 2000);
        } else {
            loadCakes();
            loadOrders();
            loadStats();
        }
    } catch (error) {
        console.error('Ошибка проверки прав:', error);
        showToast('Ошибка авторизации', 'error');
    }
}

// Переключение вкладок
function switchTab(tab) {
    document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.admin-section').forEach(s => s.classList.remove('active'));

    document.querySelector(`[onclick="switchTab('${tab}')"]`).classList.add('active');
    document.getElementById(`${tab}-section`).classList.add('active');

    if (tab === 'cakes') loadCakes();
    if (tab === 'orders') loadOrders();
    if (tab === 'stats') loadStats();
}

// Загрузка тортов для админа
async function loadCakes() {
    try {
        const response = await fetch('/api/admin/cakes', {
            headers: {
                'X-Is-Admin': 'true'
            }
        });
        const cakes = await response.json();
        renderAdminCakes(cakes);
    } catch (error) {
        console.error('Ошибка загрузки:', error);
        showToast('Ошибка загрузки тортов', 'error');
    }
}

// Отрисовка тортов в админке
function renderAdminCakes(cakes) {
    const grid = document.getElementById('adminCakesGrid');

    if (cakes.length === 0) {
        grid.innerHTML = '<div class="empty-cart">Торты не добавлены</div>';
        return;
    }

    grid.innerHTML = cakes.map(cake => `
        <div class="cake-card admin-card ${!cake.available ? 'unavailable' : ''}">
            <img src="${cake.photo}" alt="${cake.name}" class="cake-image"
                 onerror="this.src='https://via.placeholder.com/200?text=Торт'">
            <div class="cake-actions">
                <button class="cake-action-btn edit" onclick="editCake(${cake.id})">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="cake-action-btn toggle" onclick="toggleCakeAvailability(${cake.id})">
                    <i class="fas ${cake.available ? 'fa-eye' : 'fa-eye-slash'}"></i>
                </button>
                <button class="cake-action-btn delete" onclick="deleteCake(${cake.id})">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
            <div class="cake-info">
                <div class="cake-name">${cake.name}</div>
                <div class="cake-price">${cake.price} ₽</div>
                <div class="cake-weight">⚖️ ${cake.weight} кг</div>
                <div class="cake-description">${cake.description}</div>
                <div class="cake-status">
                    Статус: ${cake.available ? '✅ Доступен' : '❌ Недоступен'}
                </div>
            </div>
        </div>
    `).join('');
}

// Добавление нового торта
async function addCake(event) {
    event.preventDefault();

    const cakeData = {
        name: document.getElementById('cakeName').value,
        price: parseInt(document.getElementById('cakePrice').value),
        weight: parseFloat(document.getElementById('cakeWeight').value),
        description: document.getElementById('cakeDescription').value,
        photo: document.getElementById('cakePhoto').value
    };

    try {
        const response = await fetch('/api/admin/cakes', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Is-Admin': 'true'
            },
            body: JSON.stringify(cakeData)
        });

        if (response.ok) {
            showToast('Торт успешно добавлен!', 'success');
            document.getElementById('addCakeForm').reset();
            loadCakes();

            if (tg.HapticFeedback) {
                tg.HapticFeedback.notificationOccurred('success');
            }
        }
    } catch (error) {
        console.error('Ошибка добавления:', error);
        showToast('Ошибка при добавлении торта', 'error');
    }
}

// Редактирование торта
function editCake(cakeId) {
    fetch('/api/admin/cakes')
        .then(res => res.json())
        .then(cakes => {
            const cake = cakes.find(c => c.id === cakeId);
            if (cake) {
                document.getElementById('editCakeId').value = cake.id;
                document.getElementById('editCakeName').value = cake.name;
                document.getElementById('editCakePrice').value = cake.price;
                document.getElementById('editCakeWeight').value = cake.weight;
                document.getElementById('editCakePhoto').value = cake.photo;
                document.getElementById('editCakeDescription').value = cake.description;

                document.getElementById('editCakeModal').classList.add('open');
            }
        });
}

// Сохранение изменений торта
async function saveCakeEdit(event) {
    event.preventDefault();

    const cakeId = document.getElementById('editCakeId').value;
    const cakeData = {
        name: document.getElementById('editCakeName').value,
        price: parseInt(document.getElementById('editCakePrice').value),
        weight: parseFloat(document.getElementById('editCakeWeight').value),
        description: document.getElementById('editCakeDescription').value,
        photo: document.getElementById('editCakePhoto').value
    };

    try {
        const response = await fetch(`/api/admin/cakes/${cakeId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'X-Is-Admin': 'true'
            },
            body: JSON.stringify(cakeData)
        });

        if (response.ok) {
            showToast('Изменения сохранены!', 'success');
            closeEditModal();
            loadCakes();

            if (tg.HapticFeedback) {
                tg.HapticFeedback.notificationOccurred('success');
            }
        }
    } catch (error) {
        console.error('Ошибка сохранения:', error);
        showToast('Ошибка при сохранении', 'error');
    }
}

// Переключение доступности торта
async function toggleCakeAvailability(cakeId) {
    try {
        const response = await fetch(`/api/admin/cakes/${cakeId}`, {
            method: 'GET'
        });
        const cakes = await response.json();
        const cake = Array.isArray(cakes) ? cakes.find(c => c.id === cakeId) : cakes;

        const updateResponse = await fetch(`/api/admin/cakes/${cakeId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'X-Is-Admin': 'true'
            },
            body: JSON.stringify({ available: !cake.available })
        });

        if (updateResponse.ok) {
            showToast(`Торт ${cake.available ? 'скрыт' : 'опубликован'}`, 'success');
            loadCakes();
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showToast('Ошибка при изменении статуса', 'error');
    }
}

// Удаление торта
async function deleteCake(cakeId) {
    if (!confirm('Вы уверены, что хотите удалить этот торт?')) return;

    try {
        const response = await fetch(`/api/admin/cakes/${cakeId}`, {
            method: 'DELETE',
            headers: {
                'X-Is-Admin': 'true'
            }
        });

        if (response.ok) {
            showToast('Торт удален', 'success');
            loadCakes();

            if (tg.HapticFeedback) {
                tg.HapticFeedback.notificationOccurred('success');
            }
        }
    } catch (error) {
        console.error('Ошибка удаления:', error);
        showToast('Ошибка при удалении', 'error');
    }
}

// Закрытие модального окна редактирования
function closeEditModal() {
    document.getElementById('editCakeModal').classList.remove('open');
}

// Загрузка заказов
async function loadOrders() {
    const filter = document.getElementById('orderFilter').value;

    try {
        const response = await fetch('/api/admin/orders', {
            headers: {
                'X-Is-Admin': 'true'
            }
        });
        let orders = await response.json();

        if (filter !== 'all') {
            orders = orders.filter(o => o.status === filter);
        }

        renderOrders(orders);
    } catch (error) {
        console.error('Ошибка загрузки заказов:', error);
    }
}

// Отрисовка заказов
function renderOrders(orders) {
    const container = document.getElementById('ordersList');

    if (orders.length === 0) {
        container.innerHTML = '<div class="empty-cart">Нет заказов</div>';
        return;
    }

    container.innerHTML = `
        <table class="orders-table">
            <thead>
                <tr>
                    <th>ID</th>
                    <th>Дата</th>
                    <th>Клиент</th>
                    <th>Телефон</th>
                    <th>Сумма</th>
                    <th>Статус</th>
                    <th>Действия</th>
                </tr>
            </thead>
            <tbody>
                ${orders.map(order => `
                    <tr>
                        <td>#${order.id}</td>
                        <td>${new Date(order.createdAt).toLocaleDateString()}</td>
                        <td>${order.name}</td>
                        <td>${order.phone}</td>
                        <td>${order.totalPrice} ₽</td>
                        <td>
                            <span class="status-badge status-${order.status}">
                                ${getStatusText(order.status)}
                            </span>
                        </td>
                        <td>
                            <button onclick="updateOrderStatus(${order.id}, 'processing')" class="cake-action-btn edit">
                                <i class="fas fa-play"></i>
                            </button>
                            <button onclick="updateOrderStatus(${order.id}, 'completed')" class="cake-action-btn toggle">
                                <i class="fas fa-check"></i>
                            </button>
                            <button onclick="updateOrderStatus(${order.id}, 'cancelled')" class="cake-action-btn delete">
                                <i class="fas fa-times"></i>
                            </button>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

// Обновление статуса заказа
async function updateOrderStatus(orderId, status) {
    try {
        const response = await fetch(`/api/admin/orders/${orderId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'X-Is-Admin': 'true'
            },
            body: JSON.stringify({ status })
        });

        if (response.ok) {
            showToast(`Статус заказа обновлен`, 'success');
            loadOrders();
            loadStats();
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showToast('Ошибка при обновлении статуса', 'error');
    }
}

// Загрузка статистики
async function loadStats() {
    try {
        const response = await fetch('/api/admin/orders', {
            headers: {
                'X-Is-Admin': 'true'
            }
        });
        const orders = await response.json();

        const completedOrders = orders.filter(o => o.status === 'completed');
        const totalRevenue = completedOrders.reduce((sum, o) => sum + o.totalPrice, 0);
        const avgOrder = completedOrders.length ? Math.round(totalRevenue / completedOrders.length) : 0;

        // Подсчет популярных тортов
        const cakeCount = {};
        orders.forEach(order => {
            order.cart.forEach(item => {
                cakeCount[item.name] = (cakeCount[item.name] || 0) + 1;
            });
        });

        let popularCake = 'Нет данных';
        let maxCount = 0;
        for (const [name, count] of Object.entries(cakeCount)) {
            if (count > maxCount) {
                maxCount = count;
                popularCake = name;
            }
        }

        document.getElementById('totalOrders').textContent = orders.length;
        document.getElementById('totalRevenue').textContent = `${totalRevenue} ₽`;
        document.getElementById('avgOrder').textContent = `${avgOrder} ₽`;
        document.getElementById('popularCake').textContent = popularCake;

        // График заказов по дням
        createOrdersChart(orders);

    } catch (error) {
        console.error('Ошибка загрузки статистики:', error);
    }
}

// Создание графика заказов
function createOrdersChart(orders) {
    const ctx = document.getElementById('ordersChart').getContext('2d');

    // Группировка по дням
    const last7Days = [];
    const counts = [];

    for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dateStr = date.toLocaleDateString();
        last7Days.push(dateStr);

        const count = orders.filter(o => {
            const orderDate = new Date(o.createdAt).toLocaleDateString();
            return orderDate === dateStr;
        }).length;

        counts.push(count);
    }

    // Удаляем старый график, если есть
    if (window.ordersChart) {
        window.ordersChart.destroy();
    }

    window.ordersChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: last7Days,
            datasets: [{
                label: 'Заказы',
                data: counts,
                borderColor: '#50a8eb',
                backgroundColor: 'rgba(80, 168, 235, 0.1)',
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: {
                    display: false
                }
            }
        }
    });
}

// Вспомогательные функции
function getStatusText(status) {
    const statusMap = {
        'new': 'Новый',
        'processing': 'В обработке',
        'completed': 'Выполнен',
        'cancelled': 'Отменен'
    };
    return statusMap[status] || status;
}

function showToast(message, type) {
    // Используем ту же функцию, что и в основном приложении
    if (window.showToast) {
        window.showToast(message, type);
    } else {
        alert(message);
    }
}

// Инициализация при загрузке
document.addEventListener('DOMContentLoaded', checkAdmin);