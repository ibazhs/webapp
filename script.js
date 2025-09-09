// Конфигурация Bluetooth
const BLUETOOTH_CONFIG = {
    // UUID для ESP32 - замените на ваши значения
    SERVICE_UUID: '4fafc201-1fb5-459e-8fcc-c5c9c331914b',
    CHARACTERISTIC_UUID: 'beb5483e-36e1-4688-b7f5-ea10b0000000',
    
    // Альтернативные UUID для тестирования с другими устройствами
    // Например, для Nordic UART Service
    NORDIC_SERVICE_UUID: '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
    NORDIC_TX_CHARACTERISTIC_UUID: '6e400002-b5a3-f393-e0a9-e50e24dcca9e'
};

// Глобальные переменные
let bluetoothDevice = null;
let characteristic = null;
let isEmulationMode = false;

// Элементы DOM
const elements = {
    connectBtn: document.getElementById('connectBtn'),
    sendBtn1: document.getElementById('sendBtn1'),
    sendBtn0: document.getElementById('sendBtn0'),
    connectionIndicator: document.getElementById('connectionIndicator'),
    logContainer: document.getElementById('logContainer'),
    deviceInfo: document.getElementById('deviceInfo'),
    deviceName: document.getElementById('deviceName'),
    deviceId: document.getElementById('deviceId'),
    emulationMode: document.getElementById('emulationMode'),
    errorModal: document.getElementById('errorModal'),
    errorMessage: document.getElementById('errorMessage')
};

// Инициализация
document.addEventListener('DOMContentLoaded', () => {
    checkBluetoothSupport();
    setupEventListeners();
});

// Проверка поддержки Web Bluetooth
function checkBluetoothSupport() {
    if (!navigator.bluetooth) {
        showError('Ваш браузер не поддерживает Web Bluetooth API. Используйте Chrome, Edge или Opera.');
        elements.connectBtn.disabled = true;
    }
}

// Настройка обработчиков событий
function setupEventListeners() {
    elements.connectBtn.addEventListener('click', handleConnectionClick);
    elements.sendBtn1.addEventListener('click', () => sendCommand('1'));
    elements.sendBtn0.addEventListener('click', () => sendCommand('0'));
    elements.emulationMode.addEventListener('change', handleEmulationToggle);
}

// Обработка переключения режима эмуляции
function handleEmulationToggle(event) {
    isEmulationMode = event.target.checked;
    
    if (isEmulationMode) {
        // Отключаемся от реального устройства если подключены
        if (bluetoothDevice && bluetoothDevice.gatt.connected) {
            bluetoothDevice.gatt.disconnect();
        }
        
        // Эмулируем подключение
        simulateConnection();
    } else {
        // Отключаем эмуляцию
        disconnectDevice();
    }
}

// Эмуляция подключения для тестирования
function simulateConnection() {
    updateConnectionStatus(true);
    elements.deviceName.textContent = 'Эмулируемое устройство';
    elements.deviceId.textContent = 'EMULATED-001';
    elements.deviceInfo.style.display = 'block';
    elements.sendBtn1.disabled = false;
    elements.sendBtn0.disabled = false;
    elements.connectBtn.textContent = 'Отключить';
    
    addLogEntry('Подключено к эмулируемому устройству');
}

// Обработка клика по кнопке подключения
async function handleConnectionClick() {
    if (bluetoothDevice && bluetoothDevice.gatt.connected) {
        disconnectDevice();
    } else if (isEmulationMode) {
        simulateConnection();
    } else {
        await connectDevice();
    }
}

// Подключение к Bluetooth устройству
async function connectDevice() {
    try {
        // Показываем статус подключения
        elements.connectBtn.disabled = true;
        elements.connectBtn.textContent = 'Подключение...';
        
        // Запрашиваем устройство
        bluetoothDevice = await navigator.bluetooth.requestDevice({
            filters: [
                { services: [BLUETOOTH_CONFIG.SERVICE_UUID] },
                // Добавляем альтернативные фильтры для тестирования
                { services: [BLUETOOTH_CONFIG.NORDIC_SERVICE_UUID] },
                { namePrefix: 'ESP32' },
                { namePrefix: 'Nordic' }
            ],
            optionalServices: [
                BLUETOOTH_CONFIG.SERVICE_UUID,
                BLUETOOTH_CONFIG.NORDIC_SERVICE_UUID
            ]
        });
        
        // Обработчик отключения
        bluetoothDevice.addEventListener('gattserverdisconnected', onDisconnected);
        
        // Подключаемся к GATT серверу
        const server = await bluetoothDevice.gatt.connect();
        
        // Пытаемся получить сервис
        let service;
        try {
            service = await server.getPrimaryService(BLUETOOTH_CONFIG.SERVICE_UUID);
            characteristic = await service.getCharacteristic(BLUETOOTH_CONFIG.CHARACTERISTIC_UUID);
        } catch (error) {
            // Пробуем альтернативный сервис для тестирования
            console.log('Trying Nordic UART Service...');
            service = await server.getPrimaryService(BLUETOOTH_CONFIG.NORDIC_SERVICE_UUID);
            characteristic = await service.getCharacteristic(BLUETOOTH_CONFIG.NORDIC_TX_CHARACTERISTIC_UUID);
        }
        
        // Обновляем UI
        updateConnectionStatus(true);
        elements.deviceName.textContent = bluetoothDevice.name || 'Неизвестное устройство';
        elements.deviceId.textContent = bluetoothDevice.id;
        elements.deviceInfo.style.display = 'block';
        elements.sendBtn1.disabled = false;
        elements.sendBtn0.disabled = false;
        elements.connectBtn.textContent = 'Отключить';
        
        addLogEntry(`Подключено к ${bluetoothDevice.name || 'устройству'}`);
        
    } catch (error) {
        console.error('Connection error:', error);
        showError(`Ошибка подключения: ${error.message}`);
        elements.connectBtn.disabled = false;
        elements.connectBtn.textContent = 'Подключить устройство';
    }
}

// Отключение от устройства
function disconnectDevice() {
    if (bluetoothDevice && bluetoothDevice.gatt.connected) {
        bluetoothDevice.gatt.disconnect();
    }
    
    // Сброс состояния
    bluetoothDevice = null;
    characteristic = null;
    updateConnectionStatus(false);
    elements.deviceInfo.style.display = 'none';
    elements.sendBtn1.disabled = true;
    elements.sendBtn0.disabled = true;
    elements.connectBtn.disabled = false;
    elements.connectBtn.textContent = 'Подключить устройство';
    
    addLogEntry('Отключено от устройства');
}

// Обработчик отключения устройства
function onDisconnected() {
    console.log('Device disconnected');
    disconnectDevice();
    showError('Устройство было отключено');
}

// Отправка команды
async function sendCommand(command) {
    if (isEmulationMode) {
        // Эмуляция отправки
        addLogEntry(`Команда "${command}" отправлена (эмуляция)`);
        // Можно добавить визуальную обратную связь
        const button = command === '1' ? elements.sendBtn1 : elements.sendBtn0;
        button.classList.add('sending');
        setTimeout(() => button.classList.remove('sending'), 300);
        return;
    }
    
    if (!characteristic) {
        showError('Нет подключения к устройству');
        return;
    }
    
    try {
        // Преобразуем строку в байты
        const encoder = new TextEncoder();
        const data = encoder.encode(command);
        
        // Отправляем данные
        await characteristic.writeValue(data);
        
        addLogEntry(`Команда "${command}" отправлена`);
        
    } catch (error) {
        console.error('Send error:', error);
        showError(`Ошибка отправки: ${error.message}`);
    }
}

// Обновление статуса подключения
function updateConnectionStatus(connected) {
    const indicator = elements.connectionIndicator;
    if (connected) {
        indicator.classList.add('connected');
        indicator.querySelector('.indicator-text').textContent = 'Подключено';
    } else {
        indicator.classList.remove('connected');
        indicator.querySelector('.indicator-text').textContent = 'Отключено';
    }
}

// Добавление записи в лог
function addLogEntry(message) {
    const logContainer = elements.logContainer;
    
    // Удаляем сообщение о пустом логе
    const emptyMessage = logContainer.querySelector('.log-empty');
    if (emptyMessage) {
        emptyMessage.remove();
    }
    
    // Создаем новую запись
    const entry = document.createElement('div');
    entry.className = 'log-entry';
    
    const time = new Date().toLocaleTimeString();
    
    entry.innerHTML = `
        <span class="log-command">${message}</span>
        <span class="log-time">${time}</span>
    `;
    
    // Добавляем в начало лога
    logContainer.insertBefore(entry, logContainer.firstChild);
    
    // Ограничиваем количество записей
    const entries = logContainer.querySelectorAll('.log-entry');
    if (entries.length > 50) {
        entries[entries.length - 1].remove();
    }
}

// Показ ошибки
function showError(message) {
    elements.errorMessage.textContent = message;
    elements.errorModal.classList.add('show');
}

// Закрытие модального окна с ошибкой
function closeErrorModal() {
    elements.errorModal.classList.remove('show');
}

// Добавляем стиль для анимации отправки
const style = document.createElement('style');
style.textContent = `
    .btn-control.sending {
        animation: sendPulse 0.3s ease-out;
    }
    
    @keyframes sendPulse {
        0% { transform: scale(1); }
        50% { transform: scale(0.95); background-color: var(--primary-color); color: white; }
        100% { transform: scale(1); }
    }
`;
document.head.appendChild(style);