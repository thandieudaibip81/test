import joblib
import pandas as pd
import numpy as np

model = joblib.load("random_forest_model_patched.pkl")
scaler = joblib.load("scaler.pkl")

# Start with the known safe transaction
base_vals = [
    0.0, -1.359807134, -0.072781173, 2.536346738, 1.378155224, 
    -0.33832077, 0.462387778, 0.239598554, 0.098697901,
    0.36378697, 0.090794172, -0.551599533, -0.617800856,
    -0.991389847, -0.311169354, 1.468176972, -0.470400525,
    0.207971242, 0.02579058, 0.40399296, 0.251412098,
    -0.018306778, 0.277837576, -0.11047391, 0.066928075,
    0.128539358, -0.189114844, 0.133558377, -0.021053053,
    149.62
]

columns = ['Time', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'V7', 'V8', 'V9', 'V10', 
           'V11', 'V12', 'V13', 'V14', 'V15', 'V16', 'V17', 'V18', 'V19', 'V20', 
           'V21', 'V22', 'V23', 'V24', 'V25', 'V26', 'V27', 'V28', 'Amount']

# Search for a fraud transaction by random perturbations
print("Searching for fraud transaction...")
np.random.seed(42)
found = False
for i in range(10000):
    # Add large normal noise
    perturbation = np.random.normal(0, 5, 30)
    # Don't perturb amount and time too weirdly
    perturbation[0] = 0
    perturbation[-1] = np.random.uniform(0, 1000)
    
    test_vals = np.array(base_vals) + perturbation
    test_vals[0] = np.random.uniform(0, 100000)
    test_vals[-1] = max(0, test_vals[-1])
    
    df = pd.DataFrame([test_vals], columns=columns)
    scaled = scaler.transform(df)
    pred = model.predict(scaled)
    prob = model.predict_proba(scaled)[0][1]
    
    if pred[0] == 1 and prob > 0.8:
        print(f"Found at iteration {i}!")
        print("Probability:", prob)
        import json
        with open("fraud_data.json", "w") as f:
            json.dump([float(x) for x in test_vals], f)
        found = True
        break

if not found:
    print("Not found.")
