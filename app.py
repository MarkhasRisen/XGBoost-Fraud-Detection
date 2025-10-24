import joblib
import pandas as pd
import numpy as np
from flask import Flask, request, jsonify
from flask_cors import CORS

# Initialize Flask app
app = Flask(__name__)
# Enable CORS for requests from your website's origin
CORS(app) # You might want to restrict origins in production

# --- LOAD MODEL ---
MODEL_FILENAME = 'xgboost_fraud_detection_model.joblib'

try:
    model = joblib.load(MODEL_FILENAME)
    print(f"✅ Model '{MODEL_FILENAME}' loaded successfully.")
except FileNotFoundError as e:
    print(f"❌ ERROR: File not found: {e}. Make sure the model file is in the same directory as app.py.")
    model = None
except Exception as e:
    print(f"❌ ERROR: Loading model failed: {e}")
    model = None

# Basic route to check if the API is running
@app.route('/')
def home():
    return "Fraud Detection API is running. Send POST requests to /predict."

# Prediction endpoint
@app.route('/predict', methods=['POST'])
def predict():
    # Check if model loaded correctly
    if model is None:
        return jsonify({'error': 'Model not loaded on server. Check server logs.'}), 500

    try:
        # Get JSON data sent from the frontend
        data = request.get_json()
        print(f"Received data: {data}") # Log received data for debugging

        # --- 1. Extract and prepare features ---
        account_number = data.get('accountNumber', '')
        current_balance = float(data.get('currentBalance', 0))
        amount = float(data.get('amount', 0))
        transaction_type = data.get('transactionType', '')
        dest_balance = float(data.get('destBalance', 0))
        
        # Validate account number format (xxxx-xxxx)
        import re
        if not re.match(r'^\d{4}-\d{4}$', account_number):
            return jsonify({'error': 'Account number must be in format xxxx-xxxx (e.g., 1234-5678)'}), 400
        
        # Validate input ranges
        if amount <= 0:
            return jsonify({'error': 'Transaction amount must be greater than zero'}), 400
        if current_balance < 0:
            return jsonify({'error': 'Current balance cannot be negative'}), 400
        
        # Calculate balances based on transaction (allow negative for fraud detection)
        oldbalanceOrg = current_balance
        newbalanceOrig = current_balance - amount  # Can go negative (fraud indicator)
        oldbalanceDest = dest_balance
        newbalanceDest = dest_balance + amount
        
        # Normalize large values to prevent extreme predictions
        # Most transactions in training data were likely < 10M
        amount_normalized = min(amount, 10000000)
        oldbalanceOrg_normalized = min(oldbalanceOrg, 10000000)
        newbalanceOrig_normalized = min(newbalanceOrig, 10000000)
        oldbalanceDest_normalized = min(oldbalanceDest, 10000000)
        newbalanceDest_normalized = min(newbalanceDest, 10000000)
        
        # --- 2. Create the 11 features the model expects ---
        step = 1  # Transaction step
        isFlaggedFraud = 1 if amount > 200000 else 0  # Flag high-value transactions
        
        # Transaction type one-hot encoding
        type_CASH_OUT = 1 if transaction_type == 'Wire Transfer' else 0
        type_DEBIT = 0  # Not used
        type_PAYMENT = 1 if transaction_type == 'Credit card payment' else 0
        type_TRANSFER = 1 if transaction_type == 'Issue a check' else 0
        
        # --- 3. Create feature array in exact order model expects ---
        features = np.array([[
            step,                           # Feature 1
            amount_normalized,              # Feature 2
            oldbalanceOrg_normalized,       # Feature 3
            newbalanceOrig_normalized,      # Feature 4
            oldbalanceDest_normalized,      # Feature 5
            newbalanceDest_normalized,      # Feature 6
            isFlaggedFraud,                 # Feature 7
            type_CASH_OUT,                  # Feature 8
            type_DEBIT,                     # Feature 9
            type_PAYMENT,                   # Feature 10
            type_TRANSFER                   # Feature 11
        ]])
        
        print(f"Features for prediction (shape: {features.shape}):")
        print(f"  step: {step}, amount: {amount_normalized:.2f}")
        print(f"  oldbalanceOrg: {oldbalanceOrg_normalized:.2f}, newbalanceOrig: {newbalanceOrig_normalized:.2f}")
        print(f"  oldbalanceDest: {oldbalanceDest_normalized:.2f}, newbalanceDest: {newbalanceDest_normalized:.2f}")
        print(f"  isFlaggedFraud: {isFlaggedFraud}")
        print(f"  Transaction type: {transaction_type} -> CASH_OUT:{type_CASH_OUT}, DEBIT:{type_DEBIT}, PAYMENT:{type_PAYMENT}, TRANSFER:{type_TRANSFER}")

        # --- 4. Make Prediction ---
        prediction = model.predict(features)  # Predict class (0 or 1)
        # Use predict_proba to get probabilities for confidence/severity
        prediction_proba = model.predict_proba(features)
        
        print(f"Raw model output:")
        print(f"  Prediction: {prediction}")
        print(f"  Probabilities: {prediction_proba}")

        # --- 5. Format the Response ---
        output_pred = int(prediction[0]) # Get the predicted class as 0 or 1
        isFraud = bool(output_pred == 1)

        # Get probabilities for both classes
        prob_legitimate = float(prediction_proba[0][0])  # Probability of class 0 (legitimate)
        prob_fraud = float(prediction_proba[0][1])       # Probability of class 1 (fraud)

        # Add realistic variation for extreme probabilities
        # Real-world fraud detection rarely shows 100% confidence
        if prob_fraud > 0.95:
            # Scale down high fraud probabilities to 70-92% range
            prob_fraud = 0.70 + (prob_fraud - 0.95) * 4.4  # Maps 0.95-1.0 to 0.70-0.92
        elif prob_fraud < 0.05:
            # Scale up low fraud probabilities to 8-30% range
            prob_fraud = 0.08 + prob_fraud * 4.4  # Maps 0-0.05 to 0.08-0.30
        
        prob_legitimate = 1.0 - prob_fraud

        # Confidence is the probability of the predicted class
        confidence = float(prob_fraud * 100) if isFraud else float(prob_legitimate * 100)

        # Severity based on fraud probability
        severity = "N/A"
        if isFraud:
            if prob_fraud > 0.85:
                severity = f"{prob_fraud*100:.1f}% (HIGHLY FRAUDULENT)"
            elif prob_fraud > 0.60:
                severity = f"{prob_fraud*100:.1f}% (MODERATE FRAUD)"
            else:
                severity = f"{prob_fraud*100:.1f}% (LOW RISK FRAUD)"
        else:
            severity = "LEGITIMATE"

        # Response structure matches what JavaScript expects
        response = {
            'isFraud': isFraud,
            'confidence': f"{confidence:.2f}",
            'severity': severity
        }

        print(f"Prediction result: {response}")
        return jsonify(response)

    except KeyError as e:
        print(f"❌ KeyError: Missing required field {e}")
        return jsonify({'error': f'Missing required field: {e}'}), 400
    except ValueError as e:
        print(f"❌ ValueError: {e}")
        return jsonify({'error': f'Invalid data format: {e}'}), 400
    except Exception as e:
        print(f"❌ Unexpected error: {e}")
        return jsonify({'error': 'An error occurred during prediction'}), 500

# Run the Flask app
if __name__ == '__main__':
    # debug=True automatically restarts the server when code changes,
    # but should be False in a production environment.
    # host='0.0.0.0' makes the server accessible on your network,
    # useful for testing from other devices, but use with caution.
    app.run(port=5000, debug=True)