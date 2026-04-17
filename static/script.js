const predictionForm = document.getElementById('predictionForm');
const submitBtn = document.getElementById('submitBtn');
const resultCard = document.getElementById('resultCard');
const spinner = document.getElementById('spinner');
const verdictTitle = document.getElementById('verdictTitle');
const probabilityText = document.getElementById('probabilityText');
const probContainer = document.getElementById('probContainer');
const probBar = document.getElementById('probBar');
const errorMsg = document.getElementById('errorMsg');
const iconCircle = document.getElementById('resultIcon');

let activeContext = null;
let currentSelectedId = null;

// Theme Toggle Logic
function toggleTheme() {
    const body = document.body;
    const currentTheme = body.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    
    body.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    
    const themeIcon = document.getElementById('themeIcon');
    if (newTheme === 'dark') {
        themeIcon.classList.remove('fa-sun');
        themeIcon.classList.add('fa-moon');
    } else {
        themeIcon.classList.remove('fa-moon');
        themeIcon.classList.add('fa-sun');
    }
}

// Set initial theme
(function() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.body.setAttribute('data-theme', savedTheme);
})();

function toggleAbout() {
    const drawer = document.getElementById('aboutDrawer');
    const overlay = document.getElementById('aboutOverlay');
    if (drawer.style.display === 'flex') {
        drawer.style.display = 'none';
        overlay.style.display = 'none';
        document.body.classList.remove('about-active');
    } else {
        drawer.style.display = 'flex';
        overlay.style.display = 'block';
        document.body.classList.add('about-active');
    }
}

// Close about drawer on ESC or clicking overlay
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('about-active')) {
        toggleAbout();
    }
});

document.addEventListener('DOMContentLoaded', () => {
    const overlay = document.getElementById('aboutOverlay');
    if (overlay) {
        overlay.addEventListener('click', () => {
            if (document.body.classList.contains('about-active')) {
                toggleAbout();
            }
        });
    }
});

const icons = {
    wait: '<svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>',
    fraud: '<svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>',
    safe: '<svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>',
    suspicious: '<svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>',
    loading: ''
};

const timeInput = document.getElementById('Time');
const timeInMinutes = document.getElementById('timeInMinutes');

timeInput.addEventListener('input', (e) => {
    const seconds = parseFloat(e.target.value) || 0;
    const minutes = (seconds / 60).toFixed(1);
    timeInMinutes.innerText = `= ( ${minutes} phút )`;
});

function fillSafeData() {
    document.getElementById('Time').value = Math.floor(Math.random() * 50000);
    document.getElementById('Amount').value = (Math.random() * 80 + 10).toFixed(2);
    timeInput.dispatchEvent(new Event('input'));
    for (let i = 1; i <= 28; i++) {
        // Safe PCA features are usually very close to zero
        document.getElementById(`V${i}`).value = (Math.random() * 0.8 - 0.4).toFixed(4);
    }
}

function fillFraudData() {
    document.getElementById('Time').value = Math.floor(Math.random() * 172000);
    document.getElementById('Amount').value = (Math.random() * 1000 + 50).toFixed(2);
    timeInput.dispatchEvent(new Event('input'));
    
    // Forensically accurate Fraud Profile based on the European Credit Card dataset
    // (V14, V17, V12, V10 are the strongest negative indicators)
    // V4, V11 are typical positive indicators
    const fraudDrivers = {
        V14: -8.5, V17: -12.0, V12: -7.2, V10: -5.5,
        V4: 4.8, V11: 4.1, V1: -4.5, V3: -5.0, 
        V7: -3.5, V16: -4.0, V18: -2.8
    };
    
    for (let i = 1; i <= 28; i++) {
        let val;
        if (fraudDrivers[`V${i}`]) {
            // Apply targeted driver value with 15% random jitter
            val = (fraudDrivers[`V${i}`] + (Math.random() * 2 - 1)).toFixed(4);
        } else {
            // Other features stay relatively normal (Gaussian centered around 0)
            val = (Math.random() * 3 - 1.5).toFixed(4);
        }
        document.getElementById(`V${i}`).value = val;
    }
}

function validateInputs(jsonData) {
    let isValid = true;
    errorMsg.innerText = '';
    // Clear all error states
    document.querySelectorAll('.input-group').forEach(el => el.classList.remove('invalid'));
    document.querySelectorAll('input').forEach(input => input.classList.remove('invalid'));

    if (jsonData.Time < 0 || jsonData.Time > 172800) {
        const field = document.getElementById('Time');
        field.classList.add('invalid');
        field.closest('.input-group').classList.add('invalid');
        isValid = false;
    }
    if (jsonData.Amount < 0 || jsonData.Amount > 25000) {
        const field = document.getElementById('Amount');
        field.classList.add('invalid');
        field.closest('.input-group').classList.add('invalid');
        isValid = false;
    }
    for(let i = 1; i <= 28; i++) {
        const val = jsonData[`V${i}`];
        if (val < -100 || val > 100) {
            const field = document.getElementById(`V${i}`);
            field.classList.add('invalid');
            field.closest('.input-group').classList.add('invalid');
            isValid = false;
        }
    }
    if (!isValid) {
        errorMsg.innerText = 'Dữ liệu không nằm trong khoảng cho phép. Vui lòng kiểm tra các ô được đánh dấu đỏ.';
    }
    return isValid;
}

let currentFilter = 'all';
window.allHistory = [];

function setHistoryFilter(type) {
    currentFilter = type;
    // Update button states
    document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');
    
    // Re-render history with current filter
    renderHistory(window.allHistory);
}

async function loadHistory() {
    try {
        const response = await fetch('/history/');
        window.allHistory = await response.json();
        renderHistory(window.allHistory);
    } catch (err) {
        console.error('Failed to load history:', err);
    }
}

function renderHistory(history) {
    const list = document.getElementById('historyList');
    if (!list) return;

    // Filter the history list based on currentFilter
    const filtered = history.filter(item => {
        if (currentFilter === 'all') return true;
        const isFraud = (item.verdict === 'Gian lận' || item.verdict === 'Fraud' || item.prediction === 1);
        if (currentFilter === 'fraud') return isFraud;
        const isSafe = (item.verdict === 'An toàn' || item.verdict === 'Safe' || item.prediction === 0);
        if (currentFilter === 'safe') return isSafe;
        return true;
    });

    if (filtered.length === 0) {
        list.innerHTML = '<div class="history-empty">Không tìm thấy dữ liệu.</div>';
        return;
    }

    list.innerHTML = filtered.map(item => {
        let statusClass = 'status-safe';
        if (item.verdict === 'Gian lận' || item.verdict === 'Fraud' || item.prediction === 1) statusClass = 'status-fraud';
        else if (item.verdict === 'Nghi ngờ' || item.verdict === 'Suspicious') statusClass = 'status-suspicious';

        return `
            <div class="history-item ${item.id === currentSelectedId ? 'active' : ''}" data-id="${item.id}" onclick="selectHistoryItem(${item.id})">
                <div class="item-header">
                    <span>#${item.id}</span>
                    <span>${item.timestamp}</span>
                </div>
                <div class="item-body">
                    <span class="item-amount">$${item.amount.toLocaleString()}</span>
                    <div class="status-dot ${statusClass}"></div>
                </div>
            </div>
        `;
    }).join('');
    
    // Update Chat Selector if it exists
    const selector = document.getElementById('chatContextSelector');
    if (selector) {
        const currentVal = selector.value;
        selector.innerHTML = '<option value="">-- Chọn giao dịch --</option>' + 
            history.map(item => `<option value="${item.id}">#${item.id} - $${item.amount}</option>`).join('');
        selector.value = currentVal;
    }
}

async function selectHistoryItem(id) {
    if (currentSelectedId === id) {
        resetUI();
        return;
    }
    
    currentSelectedId = id;
    document.querySelectorAll('.history-item').forEach(el => el.classList.remove('active'));
    const target = document.querySelector(`.history-item[data-id="${id}"]`);
    if (target) target.classList.add('active');

    try {
        const response = await fetch(`/history/${id}`);
        const data = await response.json();
        
        document.getElementById('Time').value = data.Time;
        document.getElementById('Amount').value = data.Amount;
        for (let i = 1; i <= 28; i++) {
            document.getElementById(`V${i}`).value = data.V[`V${i}`];
        }
        timeInput.dispatchEvent(new Event('input'));

        activeContext = data;
        renderResult({
            verdict: data.verdict,
            probability: data.probability,
            prediction: data.prediction,
            analysis: data.analysis
        });
    } catch (e) {
        console.error("Select history item failed", e);
    }
}

function resetUI() {
    currentSelectedId = null;
    document.querySelectorAll('.history-item').forEach(el => el.classList.remove('active'));
    document.getElementById('predictionForm').reset();
    timeInput.dispatchEvent(new Event('input'));
    
    const verdictTitle = document.getElementById('verdictTitle');
    const probabilityText = document.getElementById('probabilityText');
    const resCard = document.getElementById('resultCard');
    const probContainer = document.getElementById('probContainer');
    const resIcon = document.getElementById('resultIcon');
    const analysisOutput = document.getElementById('aiAnalysisBox');
    const aiAnalyzeBtn = document.getElementById('aiAnalyzeBtn');

    verdictTitle.innerText = "Đang chờ Dữ liệu";
    probabilityText.innerText = "Nhập thông số để chạy mô hình AI...";
    resCard.classList.remove('state-safe', 'state-fraud', 'state-suspicious');
    probContainer.classList.add('hidden');
    resIcon.style.display = 'flex';
    if (analysisOutput) {
        analysisOutput.classList.add('hidden');
    }
    if (aiAnalyzeBtn) {
        aiAnalyzeBtn.classList.add('hidden');
        aiAnalyzeBtn.disabled = false;
        aiAnalyzeBtn.innerText = "Phân tích kết quả bằng AI";
    }
    activeContext = null;
}

predictionForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData(predictionForm);
    const jsonData = {};
    formData.forEach((value, key) => {
        jsonData[key] = parseFloat(value);
    });

    if (!validateInputs(jsonData)) return;

    resultCard.classList.remove('state-safe', 'state-fraud', 'state-suspicious');
    document.getElementById('aiAnalysisBox').classList.add('hidden');
    const aiAnalyzeBtn = document.getElementById('aiAnalyzeBtn');
    if (aiAnalyzeBtn) aiAnalyzeBtn.classList.add('hidden');
    
    submitBtn.disabled = true;
    submitBtn.innerHTML = 'Đang phân tích...';
    iconCircle.innerHTML = icons.loading;
    spinner.style.display = 'block';
    verdictTitle.innerText = 'Đang xử lý...';
    probabilityText.innerText = 'Đang phân tích các đặc trưng PCA...';
    probContainer.classList.add('hidden');
    probBar.style.width = '0%';
    errorMsg.innerText = '';

    try {
        const response = await fetch('/predict/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(jsonData)
        });

        if(!response.ok) {
            const errData = await response.json();
            throw new Error(errData.detail || 'Không thể phân tích giao dịch.');
        }

        const data = await response.json();
        activeContext = { ...jsonData, ...data };

        setTimeout(() => {
            renderResult(data);
            loadHistory();
        }, 800);

    } catch(err) {
        spinner.style.display = 'none';
        iconCircle.innerHTML = icons.wait;
        verdictTitle.innerText = 'Phân tích Thất bại';
        probabilityText.innerText = 'Vui lòng kiểm tra lại kết nối hoặc log của server.';
        errorMsg.innerText = err.message;
        submitBtn.disabled = false;
        submitBtn.innerHTML = 'Bắt đầu Dự đoán';
    }
});

function renderResult(data) {
    spinner.style.display = 'none';
    submitBtn.disabled = false;
    submitBtn.innerHTML = 'Bắt đầu Dự đoán';
    
    probContainer.classList.remove('hidden');
    const fraudProb = data.probability;
    const probPercent = (fraudProb * 100).toFixed(3); // V18: 3 decimal places for higher precision

    resultCard.classList.remove('state-safe', 'state-fraud', 'state-suspicious');

    if (fraudProb >= 0.75) { // Synced with app.py v18 thresholds
        probBar.style.width = `${probPercent}%`;
        resultCard.classList.add('state-fraud');
        iconCircle.innerHTML = icons.fraud;
        verdictTitle.innerText = 'Phát hiện Gian lận!';
        probabilityText.innerHTML = `Mức độ Rủi ro: <strong>${probPercent}%</strong><br><small>Giao dịch có dấu hiệu bất thường nghiêm trọng.</small>`;
    } else if (fraudProb >= 0.35) { // Synced with app.py v18 thresholds
        probBar.style.width = `${probPercent}%`;
        resultCard.classList.add('state-suspicious');
        iconCircle.innerHTML = icons.suspicious;
        verdictTitle.innerText = 'Giao dịch Nghi ngờ';
        probabilityText.innerHTML = `Xác suất Nghi ngờ: <strong>${probPercent}%</strong><br><small>Hệ thống phát hiện một số yếu tố không chắc chắn.</small>`;
    } else {
        const safePercent = ((1 - fraudProb) * 100).toFixed(3);
        probBar.style.width = `${safePercent}%`;
        resultCard.classList.add('state-safe');
        iconCircle.innerHTML = icons.safe;
        verdictTitle.innerText = 'Giao dịch An toàn';
        probabilityText.innerHTML = `Độ tin cậy An toàn: <strong>${safePercent}%</strong><br><small>Không tìm thấy dấu hiệu gian lận nào.</small>`;
    }

    const aiAnalyzeBtn = document.getElementById('aiAnalyzeBtn');
    if (aiAnalyzeBtn) {
        aiAnalyzeBtn.classList.remove('hidden');
    }
}

function triggerAIAnalysis() {
    if (!activeContext) return;
    
    const aiAnalyzeBtn = document.getElementById('aiAnalyzeBtn');
    if (aiAnalyzeBtn) {
        aiAnalyzeBtn.disabled = true;
        aiAnalyzeBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Đang phân tích...';
    }
    
    // Pass current context into fetch
    fetchAIAnalysis(activeContext);
}

async function fetchAIAnalysis(data) {
    const aiBox = document.getElementById('aiAnalysisBox');
    const aiText = document.getElementById('aiAnalysisText');
    const aiAnalyzeBtn = document.getElementById('aiAnalyzeBtn');

    if (aiBox) aiBox.classList.remove('hidden');
    if (aiText) aiText.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Trí tuệ nhân tạo đang phân tích các biến số...';

    try {
        const response = await fetch('/analyze/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                data: activeContext,
                prediction: parseInt(data.prediction || data.fraud_prediction || 0),
                probability: parseFloat(data.probability || 0),
                history: window.allHistory || []
            })
        });
        const result = await response.json();
        if (aiText) aiText.innerText = result.analysis;
    } catch (e) {
        if (aiText) aiText.innerText = "Không thể kết nối với AI để phân tích kết quả.";
    } finally {
        if (aiAnalyzeBtn) {
            aiAnalyzeBtn.disabled = false;
            aiAnalyzeBtn.innerText = "Phân tích kết quả bằng AI";
        }
    }
}

function toggleChat() {
    document.getElementById('chatWindow').classList.toggle('hidden');
    // Refresh selector when opening chat
    if (!document.getElementById('chatWindow').classList.contains('hidden')) {
        loadHistory();
    }
}

function resetChat() {
    const chatBody = document.getElementById('chatBody');
    chatBody.innerHTML = '<div class="message ai-msg">Hội thoại đã được làm mới. Tôi có thể giúp gì thêm cho bạn về bảo mật và gian lận thẻ tín dụng?</div>';
    activeContext = null;
    document.getElementById('chatContextSelector').value = "";
    
    // Smooth transition for clearing
    chatBody.style.opacity = '0';
    setTimeout(() => {
        chatBody.style.opacity = '1';
    }, 100);
}

async function updateChatContext() {
    const selector = document.getElementById('chatContextSelector');
    const id = selector.value;
    if (!id) {
        activeContext = null;
        return;
    }
    
    try {
        const response = await fetch(`/history/${id}`);
        const data = await response.json();
        activeContext = data;
        
        // Add a message to chat indicating context switch
        const body = document.getElementById('chatBody');
        const contextDiv = document.createElement('div');
        contextDiv.className = 'message ai-msg context-msg';
        contextDiv.style.background = 'rgba(56, 189, 248, 0.1)';
        contextDiv.style.border = '1px dashed var(--primary-btn)';
        contextDiv.innerHTML = `<i>Đã chọn giao dịch #${id} ($${data.Amount}) làm ngữ cảnh. Hãy hỏi tôi về nó!</i>`;
        body.appendChild(contextDiv);
        body.scrollTop = body.scrollHeight;
    } catch (e) {
        console.error("Update chat context failed", e);
    }
}

async function sendChatMessage() {
    const input = document.getElementById('chatInput');
    const body = document.getElementById('chatBody');
    const msg = input.value.trim();
    if (!msg) return;

    const userDiv = document.createElement('div');
    userDiv.className = 'message user-msg';
    userDiv.innerText = msg;
    body.appendChild(userDiv);
    input.value = '';
    body.scrollTop = body.scrollHeight;

    const typingDiv = document.createElement('div');
    typingDiv.className = 'message ai-msg';
    typingDiv.innerHTML = '<i class="fas fa-circle-notch fa-spin"></i> ...';
    body.appendChild(typingDiv);
    body.scrollTop = body.scrollHeight;

    try {
        const response = await fetch('/chat/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                message: msg,
                context: activeContext 
            })
        });
        const data = await response.json();
        typingDiv.innerText = data.response;
    } catch (e) {
        typingDiv.innerText = "Xin lỗi, tôi đang gặp trục trặc kỹ thuật.";
    }
    body.scrollTop = body.scrollHeight;
}

document.getElementById('chatInput').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendChatMessage();
});

document.addEventListener('DOMContentLoaded', () => {
    loadHistory();
});
