import joblib
import sys

print("Loading model...")
try:
    model = joblib.load("random_forest_model.pkl")
    # Patch the model
    # A RandomForestClassifier has an 'estimators_' attribute
    if hasattr(model, 'estimators_'):
        for est in model.estimators_:
            if not hasattr(est, 'monotonic_cst'):
                est.monotonic_cst = None
    
    # Also patch the `model.monotonic_cst` if Random Forest itself needs it
    if not hasattr(model, 'monotonic_cst'):
        model.monotonic_cst = None

    print("Saving patched model...")
    joblib.dump(model, "random_forest_model_patched.pkl")
    print("Patched successfully.")
except Exception as e:
    print(f"Error patching model: {e}")
