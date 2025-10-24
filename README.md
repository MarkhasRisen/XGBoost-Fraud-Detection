# Banco de Caparas Fraud Detection — Setup Guide

This project is a small web app that analyzes transactions for potential fraud. It has:
- A frontend (HTML/CSS/JS) dashboard with charts, a transaction form, and a collapsible sidebar.
- A Python Flask API that serves a pre-trained XGBoost model for predictions.

Below are the steps to get everything running on Windows.

## Prerequisites
- Windows 10/11
- Python 3.9+ (3.10 recommended)
- A modern browser (Edge/Chrome/Firefox)
- Optional: VS Code with the Live Server extension for a quick local web server

## 1) Backend API (Flask) setup
The frontend expects the API at `http://127.0.0.1:5000/predict`.

1. Open PowerShell in the project folder:
   - Folder: `c:\Users\markr\Downloads\fraud-detection`

2. Create and activate a virtual environment, then install dependencies:
```powershell
# Create venv (use your installed Python; 'py' launcher works on most Windows setups)
py -3 -m venv .venv; .\.venv\Scripts\Activate.ps1

# Upgrade pip and install required packages
python -m pip install --upgrade pip
pip install Flask flask-cors joblib xgboost numpy scikit-learn
```

3. Place the model file next to `app.py`:
- Expected filename: `xgboost_fraud_detection_model.joblib`
- Location: `c:\Users\markr\Downloads\fraud-detection\xgboost_fraud_detection_model.joblib`

4. Start the API:
```powershell
python app.py
```
- You should see something like: `* Running on http://127.0.0.1:5000/`
- Keep this terminal running while you use the web app.

## 2) Frontend (website) setup
You can open `index.html` directly or serve it via a tiny local web server.

- Quick open (no server):
  - Double‑click `index.html` or drag it into your browser.

- Recommended (local server for best compatibility):
  - Option A: VS Code “Live Server” extension → Open `index.html` → “Open with Live Server”.
  - Option B: Python’s simple server:
```powershell
# From the project folder
py -3 -m http.server 5500
# Then visit: http://127.0.0.1:5500/
```

## 3) Using the app
- Transaction page: Enter account numbers (format `xxxx-xxxx`) and amounts (commas allowed). Click “Analyze Transaction”.
- Dashboard page: Shows status distribution (pie), amount ranges (bar), and recent transactions.
- About page: Model details and an “API status” button to quickly verify the backend is reachable.
- Sidebar: Click the collapse button, the logo, or the tiny expand button to toggle. The collapsed state is remembered.

## 4) Configuration tips
- API URL: If your API runs elsewhere, edit `API_URL` in `script.js`:
  - Current default: `http://127.0.0.1:5000/predict`
- Sidebar preference is stored in localStorage under the key `sidebarCollapsed`.

## 5) Troubleshooting
- API connection errors / "ERROR: API Connection Failed":
  - Confirm the Flask server is running and reachable at `http://127.0.0.1:5000/`.
  - Verify Windows Firewall isn’t blocking Python.

- `python app.py` exits immediately (exit code 1):
  - Missing packages → run the install commands above.
  - Model file missing or misnamed → ensure `xgboost_fraud_detection_model.joblib` exists next to `app.py`.
  - Port in use → another process is using 5000. Stop it or run Flask on a different port and update `API_URL`.

- CORS issues:
  - Make sure `flask-cors` is installed and enabled in `app.py` (typically `from flask_cors import CORS; CORS(app)`).

- Charts not showing data:
  - The dashboard updates after you submit at least one transaction. The list keeps the 100 most recent entries.

- Collapsed logo not visible:
  - Hard refresh the page (Ctrl+F5) to ensure updated styles load.

## 6) Project structure
```
fraud-detection/
├─ index.html          # Web UI (sidebar, pages, charts)
├─ styles.css          # Theme, layout, collapsed sidebar styles
├─ script.js           # UI logic, charts, API calls, sidebar behavior
├─ app.py              # Flask API serving the XGBoost model
├─ xgboost_fraud_detection_model.joblib  # Model file (place here)
└─ package.json        # Present but not used for serving/building
```

## 7) Notes
- The model predicts fraud likelihood; business rules/thresholds may further filter alerts.
- The frontend is static; there’s no Node build step. You can ignore `package.json`.

---
If you’d like, I can add a `requirements.txt` and a one‑click script to create the venv and start the API to streamline setup even further.
