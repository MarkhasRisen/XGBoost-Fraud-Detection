const countryToCities = {
  Philippines: ["Manila", "Cebu", "Davao", "Quezon City", "Makati", "Pasig", "Caloocan"],
  USA: ["New York", "Los Angeles", "Chicago", "Houston", "Phoenix", "Philadelphia", "San Antonio"],
  Canada: ["Toronto", "Vancouver", "Montreal", "Calgary", "Ottawa", "Edmonton", "Winnipeg"],
  UK: ["London", "Manchester", "Birmingham", "Leeds", "Glasgow", "Liverpool", "Newcastle"],
  Australia: ["Sydney", "Melbourne", "Brisbane", "Perth", "Adelaide", "Gold Coast", "Canberra"],
  Japan: ["Tokyo", "Osaka", "Yokohama", "Nagoya", "Sapporo", "Fukuoka", "Kobe"],
  Germany: ["Berlin", "Munich", "Frankfurt", "Hamburg", "Cologne", "Stuttgart", "Düsseldorf"],
  France: ["Paris", "Marseille", "Lyon", "Toulouse", "Nice", "Nantes", "Strasbourg"],
}

// Transaction storage (using localStorage)
const transactions = JSON.parse(localStorage.getItem("transactions")) || []

// DOM Elements
const transactionForm = document.getElementById("transaction-form")
const transactionPage = document.getElementById("transaction-page")
const logPage = document.getElementById("log-page")
const aboutPage = document.getElementById("about-page")
const sidebar = document.getElementById('sidebar')
const collapseBtn = document.getElementById('collapse-btn')
const navBtns = document.querySelectorAll(".nav-btn")
const resultModal = document.getElementById("result-modal")
const modalCloseBtn = document.getElementById("modal-close-btn")
const modalClose = document.querySelector(".modal-close")
const transactionTbody = document.getElementById("transaction-tbody")
const transactionTypeSelect = document.getElementById("transaction-type")
const accountNumberInput = document.getElementById("account-number")
const destAccountInput = document.getElementById("dest-account")
const sidebarLogo = document.querySelector('.sidebar-logo')
const expandBtn = document.getElementById('expand-btn')

// --- URL of your Python API ---
const API_URL = 'http://127.0.0.1:5000/predict';

// --- Format account number as user types ---
function formatAccountNumber(input) {
  // Remove all non-digit characters
  let value = input.value.replace(/\D/g, '');
  
  // Limit to 8 digits
  value = value.substring(0, 8);
  
  // Add dash after 4th digit
  if (value.length > 4) {
    value = value.substring(0, 4) + '-' + value.substring(4);
  }
  
  input.value = value;
}

// --- Format number inputs to allow only valid decimal numbers ---
function formatNumberInput(input) {
  // Remove commas first
  let value = input.value.replace(/,/g, '');
  
  // Remove any characters that aren't digits or decimal point
  value = value.replace(/[^\d.]/g, '');
  
  // Ensure only one decimal point
  const parts = value.split('.');
  if (parts.length > 2) {
    value = parts[0] + '.' + parts.slice(1).join('');
  }
  
  // Limit to 2 decimal places
  if (parts.length === 2 && parts[1].length > 2) {
    value = parts[0] + '.' + parts[1].substring(0, 2);
  }
  
  // Add commas for thousands separator
  if (value) {
    const splitValue = value.split('.');
    const integerPart = splitValue[0];
    const decimalPart = splitValue[1];
    
    // Add commas to integer part
    const formattedInteger = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    
    // Combine with decimal part if exists
    value = decimalPart !== undefined ? formattedInteger + '.' + decimalPart : formattedInteger;
  }
  
  input.value = value;
}

// Add event listeners for account number formatting
accountNumberInput.addEventListener('input', function(e) {
  formatAccountNumber(e.target);
});

destAccountInput.addEventListener('input', function(e) {
  formatAccountNumber(e.target);
});

// Add event listeners for number formatting
const numberInputs = [
  document.getElementById('current-balance'),
  document.getElementById('transaction-amount'),
  document.getElementById('dest-balance')
];

numberInputs.forEach(input => {
  if (input) {
    input.addEventListener('input', function(e) {
      formatNumberInput(e.target);
    });
  }
});

// --- Event Listeners ---

// Show/Hide transaction detail sections based on type (removed - no longer needed)

// Populate city dropdown based on country selection (removed - no longer needed)

// Handle sidebar navigation
navBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const page = btn.getAttribute("data-page")

    // Update active button style
    navBtns.forEach((b) => b.classList.remove("active"))
    btn.classList.add("active")

    // Show the selected page and hide others
    document.querySelectorAll(".page").forEach((p) => p.classList.remove("active"))

    if (page === "transaction") {
      transactionPage.classList.add("active")
    } else if (page === "log") {
      logPage.classList.add("active")
      // Update dashboard when switching to log page
      renderTransactionLog()
      // Reinitialize or update chart (important if data changes)
      if (fraudPieChart) {
         updateDashboardStats(); // Update chart data
      } else {
         initializeChart(); // Initialize if not already done
         updateDashboardStats();
      }
    } else if (page === "about") {
      aboutPage.classList.add("active")
    }
  })
})

// Handle form submission (Main logic)
transactionForm.addEventListener("submit", async (e) => {
  e.preventDefault() // Prevent default page reload

  const selectedType = transactionTypeSelect.value;
  // Remove commas before parsing numbers
  const amount = parseFloat(document.getElementById("transaction-amount").value.replace(/,/g, '')) || 0;
  const currentBalance = parseFloat(document.getElementById("current-balance").value.replace(/,/g, '')) || 0;
  const destBalance = parseFloat(document.getElementById("dest-balance").value.replace(/,/g, '')) || 0;
  
  // Validate amounts
  if (amount <= 0) {
    alert('Transaction amount must be greater than 0');
    return;
  }
  if (currentBalance < 0) {
    alert('Current balance cannot be negative');
    return;
  }

  // --- Prepare Data for API ---
  const formData = {
    accountNumber: document.getElementById("account-number").value,
    currentBalance: currentBalance,
    transactionType: selectedType,
    amount: amount,
    destAccount: document.getElementById("dest-account").value,
    destBalance: destBalance,
    timestamp: new Date().toLocaleTimeString("en-US", { hour12: false }),
  }

  // Show loading state in the modal
  showLoadingModal();

  // --- Call Fraud Detection API ---
  const prediction = await predictFraud(formData);

  // --- Process API Response ---
  // Add transaction to local storage log
  const transaction = {
    ...formData, // Spread operator to copy formData properties
    isFraud: prediction.isFraud,
    confidence: prediction.confidence,
    severity: prediction.severity,
  }
  transactions.unshift(transaction); // Add to beginning of array
  if (transactions.length > 100) transactions.pop(); // Limit log size
  localStorage.setItem("transactions", JSON.stringify(transactions));

  // Update dashboard visuals
  updateDashboardStats();
  if (logPage.classList.contains('active')) { // Update log table only if visible
      renderTransactionLog();
  }

  // Show result in the modal
  showResultModal(prediction, formData);

  // Reset the form for the next entry
  transactionForm.reset();
  document.querySelectorAll(".transaction-details-group").forEach((group) => {
    group.style.display = "none";
  });
})

// --- Helper Functions ---

// Function to show modal in loading state
function showLoadingModal() {
    const modalBody = document.getElementById("modal-body");
    const modalTitle = document.getElementById("modal-title");

    modalTitle.textContent = "Processing Transaction...";
    modalBody.innerHTML = `
        <div class="result-item">
            <span class="result-label">Status:</span>
            <span class="result-value">Analyzing...</span>
        </div>
        <p style="text-align: center; margin-top: 20px;">Please wait.</p>
    `;
    resultModal.classList.add("show"); // Use class to show modal
}

// Function to call the Python API
async function predictFraud(formData) {
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(formData) // Send data as JSON
        });

        if (!response.ok) { // Check for server errors (4xx, 5xx)
            const errorData = await response.json();
            console.error('API Error Response:', errorData);
            return { isFraud: true, confidence: "0.00", severity: `API ERROR: ${errorData.error || response.statusText}` };
        }

        const prediction = await response.json(); // Parse successful JSON response
        return prediction; // Expected: { isFraud: boolean, confidence: string, severity: string }

    } catch (error) { // Catch network errors (server down, CORS, etc.)
        console.error('Fetch Network Error:', error);
        return { isFraud: true, confidence: "0.00", severity: "ERROR: API Connection Failed" };
    }
}

// Function to display the prediction result in the modal
function showResultModal(prediction, formData) {
  const modalBody = document.getElementById("modal-body")
  const modalTitle = document.getElementById("modal-title")

  const status = prediction.isFraud ? "FRAUDULENT" : "LEGITIMATE"
  const statusClass = prediction.isFraud ? "fraud" : "legitimate" // For CSS styling

  modalTitle.textContent = `Transaction ${status}`

  // Build HTML for modal body
  modalBody.innerHTML = `
        <div class="result-item">
            <span class="result-label">Status:</span>
            <span class="result-value ${statusClass}">${status}</span>
        </div>
        <div class="result-item">
            <span class="result-label">Confidence:</span>
            <span class="result-value">${prediction.confidence}%</span>
        </div>
        <div class="result-item">
            <span class="result-label">Severity:</span>
            <span class="result-value">${prediction.severity}</span>
        </div>
        <hr> <div class="result-item">
            <span class="result-label">Account:</span>
            <span class="result-value">${formData.accountNumber}</span>
        </div>
        <div class="result-item">
            <span class="result-label">Type:</span>
            <span class="result-value">${formData.transactionType}</span>
        </div>
         <div class="result-item">
            <span class="result-label">Amount:</span>
            <span class="result-value">${formData.amount.toFixed(2)}</span>
        </div>
        
    `
  // Ensure modal is shown (it might still be loading)
  resultModal.classList.add("show")
}

// Function to close the modal
function closeModal() {
  resultModal.classList.remove("show")
}

// Add event listeners to modal close buttons
modalCloseBtn.addEventListener("click", closeModal)
modalClose.addEventListener("click", closeModal)

// Close modal if user clicks outside the modal content
resultModal.addEventListener("click", (e) => {
  if (e.target === resultModal) { // Check if click is on the modal backdrop
    closeModal()
  }
})

// --- Dashboard Chart and Stats ---

let fraudPieChart; // Global variable for the chart instance
let amountBarChart; // Global variable for amount distribution chart

// Function to initialize the Pie Chart
function initializeChart() {
    const ctx = document.getElementById('fraudPieChart').getContext('2d');
    // Destroy previous chart instance if it exists, to prevent memory leaks
    if (fraudPieChart) {
        fraudPieChart.destroy();
    }
    fraudPieChart = new Chart(ctx, {
        type: 'pie',
        data: {
            labels: ['Legitimate', 'Fraudulent'],
            datasets: [{
                data: [0, 0], // Initial data
                backgroundColor: ['#253a07', '#FF4D4D'], // Green, Red
                borderColor: ['#ffffff', '#ffffff'],
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { padding: 20, font: { size: 14 } }
                }
            }
        }
    });
    
    // Initialize Amount Distribution Bar Chart
    const ctxBar = document.getElementById('amountBarChart').getContext('2d');
    if (amountBarChart) {
        amountBarChart.destroy();
    }
    amountBarChart = new Chart(ctxBar, {
        type: 'bar',
        data: {
            labels: ['0-1K', '1K-10K', '10K-50K', '50K-100K', '100K+'],
            datasets: [{
                label: 'Legitimate',
                data: [0, 0, 0, 0, 0],
                backgroundColor: '#253a07',
                borderColor: '#1b2a05',
                borderWidth: 1
            }, {
                label: 'Fraudulent',
                data: [0, 0, 0, 0, 0],
                backgroundColor: '#FF4D4D',
                borderColor: '#CC0000',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { precision: 0 }
                }
            },
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { padding: 15, font: { size: 12 } }
                }
            }
        }
    });
}

// Function to update dashboard statistics and chart data
function updateDashboardStats() {
    const totalTransactions = transactions.length;
    const fraudulentTransactions = transactions.filter(t => t.isFraud).length;
    const legitimateTransactions = totalTransactions - fraudulentTransactions;

    // Calculate fraud rate percentage
    const fraudRate = totalTransactions > 0 ? ((fraudulentTransactions / totalTransactions) * 100).toFixed(1) : 0;
    
    // Calculate average confidence score
    const avgConfidence = totalTransactions > 0 
        ? (transactions.reduce((sum, t) => sum + parseFloat(t.confidence), 0) / totalTransactions).toFixed(1)
        : 0;
    
    // Calculate total transaction amount
    const totalAmount = transactions.reduce((sum, t) => sum + (parseFloat(t.amount) || 0), 0);
    
    // Categorize amounts into ranges for bar chart
    const amountRanges = {
        legitimate: [0, 0, 0, 0, 0],
        fraudulent: [0, 0, 0, 0, 0]
    };
    
    transactions.forEach(t => {
        const amount = parseFloat(t.amount) || 0;
        let rangeIndex;
        if (amount < 1000) rangeIndex = 0;
        else if (amount < 10000) rangeIndex = 1;
        else if (amount < 50000) rangeIndex = 2;
        else if (amount < 100000) rangeIndex = 3;
        else rangeIndex = 4;
        
        if (t.isFraud) {
            amountRanges.fraudulent[rangeIndex]++;
        } else {
            amountRanges.legitimate[rangeIndex]++;
        }
    });

    // Update stat card counters
    document.getElementById('total-transactions').textContent = totalTransactions;
    document.getElementById('fraud-count').textContent = fraudulentTransactions;
    document.getElementById('legitimate-count').textContent = legitimateTransactions;
    document.getElementById('fraud-rate').textContent = fraudRate + '%';
    document.getElementById('avg-confidence').textContent = avgConfidence + '%';
    document.getElementById('total-amount').textContent = '₱' + totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    // Update pie chart data if chart is initialized
    if (fraudPieChart) {
        fraudPieChart.data.datasets[0].data = [legitimateTransactions, fraudulentTransactions];
        fraudPieChart.update();
    }
    
    // Update bar chart data if chart is initialized
    if (amountBarChart) {
        amountBarChart.data.datasets[0].data = amountRanges.legitimate;
        amountBarChart.data.datasets[1].data = amountRanges.fraudulent;
        amountBarChart.update();
    }
}

// Function to render the transaction log table (showing recent items)
function renderTransactionLog() {
    transactionTbody.innerHTML = "" // Clear previous entries

    if (transactions.length === 0) {
        transactionTbody.innerHTML =
            '<tr><td colspan="5" style="text-align: center; padding: 20px;">No transactions yet</td></tr>'
        return
    }

    // Show only the 10 most recent transactions
    const recentTransactions = transactions.slice(0, 10);

    recentTransactions.forEach((transaction) => {
        const row = document.createElement("tr")
        const statusClass = transaction.isFraud ? "fraudulent" : "legitimate" // CSS class
        const statusText = transaction.isFraud ? "FRAUDULENT" : "LEGITIMATE"

        row.innerHTML = `
            <td>${transaction.timestamp}</td>
            <td>${transaction.accountNumber}</td>
            <td>${transaction.transactionType}</td>
            <td><span class="fraud-status ${statusClass}">${statusText}</span></td> <td>${transaction.severity}</td>
        `
        transactionTbody.appendChild(row)
    })
}

// --- Initialization ---

// Run when the DOM is fully loaded
document.addEventListener("DOMContentLoaded", () => {
  // Set initial active button and page
  navBtns[0].classList.add("active")
  transactionPage.classList.add("active")

  // Removed legacy citySelect handling (no city/country fields in UI)

  // Initialize dashboard
  initializeChart()
  updateDashboardStats()
  // Render log only if log page is initially active (optional, depends on default view)
  // if (logPage.classList.contains('active')) {
  //   renderTransactionLog();
  // }

  // Restore sidebar collapse state
  try {
    const saved = localStorage.getItem('sidebarCollapsed')
    if (saved === 'true') {
      sidebar.classList.add('collapsed')
    }
    // Sync button state with current sidebar state
    updateCollapseUI()
  } catch (_) { /* ignore */ }

  // Collapse/expand handler
  if (collapseBtn) {
    collapseBtn.addEventListener('click', () => {
      toggleSidebarCollapsed()
    })
  }

  // Allow expanding by clicking the logo area when collapsed (since button is hidden)
  if (sidebarLogo) {
    sidebarLogo.addEventListener('click', () => {
      if (sidebar.classList.contains('collapsed')) {
        toggleSidebarCollapsed(false) // expand
      }
    })
  }

  // Expand button (visible only when collapsed)
  if (expandBtn) {
    expandBtn.addEventListener('click', () => {
      toggleSidebarCollapsed(false)
    })
  }
})

// Update collapse button UI state (aria, icon, label)
function updateCollapseUI() {
  if (!collapseBtn) return;
  const isCollapsed = sidebar.classList.contains('collapsed')
  collapseBtn.setAttribute('aria-expanded', String(!isCollapsed))
  const iconEl = collapseBtn.querySelector('.collapse-icon')
  const labelEl = collapseBtn.querySelector('.collapse-label')
  if (iconEl) iconEl.textContent = isCollapsed ? '»' : '«'
  if (labelEl) labelEl.textContent = isCollapsed ? 'Expand' : 'Collapse'
  // Tooltip on logo only when collapsed
  if (sidebarLogo) {
    if (isCollapsed) {
      sidebarLogo.setAttribute('title', 'Expand sidebar')
      sidebarLogo.setAttribute('aria-label', 'Expand sidebar')
    } else {
      sidebarLogo.removeAttribute('title')
      sidebarLogo.removeAttribute('aria-label')
    }
  }
}

// Toggle or set collapsed state and persist
function toggleSidebarCollapsed(forceValue) {
  const willCollapse = typeof forceValue === 'boolean' ? forceValue : !sidebar.classList.contains('collapsed')
  sidebar.classList.toggle('collapsed', willCollapse)
  try {
    localStorage.setItem('sidebarCollapsed', willCollapse)
  } catch (_) { /* ignore */ }
  updateCollapseUI()
}

// --- About Page: API Status Check ---
const apiStatusBtn = document.getElementById('check-api-status');
const apiStatusEl = document.getElementById('api-status');
const API_BASE = API_URL.replace(/\/predict$/, '');

if (apiStatusBtn) {
  apiStatusBtn.addEventListener('click', async () => {
    apiStatusEl.textContent = 'Checking...';
    apiStatusEl.style.color = '#666';
    try {
      const res = await fetch(`${API_BASE}/`);
      if (res.ok) {
        const text = await res.text();
        apiStatusEl.textContent = 'API is running';
        apiStatusEl.style.color = '#1b5e20';
      } else {
        apiStatusEl.textContent = `API error: ${res.status}`;
        apiStatusEl.style.color = '#b71c1c';
      }
    } catch (e) {
      apiStatusEl.textContent = 'Cannot connect to API';
      apiStatusEl.style.color = '#b71c1c';
    }
  });
}