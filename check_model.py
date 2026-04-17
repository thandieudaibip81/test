import joblib
import numpy as np

model = joblib.load("random_forest_model_patched.pkl")
print("Model classes:", model.classes_)

# Test a dummy zero input
dummy = np.zeros((1, 30))
pred = model.predict(dummy)
proba = model.predict_proba(dummy)

print("Dummy Prediction:", pred)
print("Dummy Probability:", proba)
