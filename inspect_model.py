import joblib
import warnings
warnings.filterwarnings('ignore')

# Load the model
model = joblib.load('xgboost_fraud_detection_model.joblib')

print("="*50)
print("MODEL INSPECTION")
print("="*50)
print(f"\nModel type: {type(model)}")
print(f"Model class: {model.__class__.__name__}")

# Check for feature information
if hasattr(model, 'n_features_in_'):
    print(f"\nNumber of features expected: {model.n_features_in_}")
else:
    print("\nNumber of features: Not available")

if hasattr(model, 'feature_names_in_'):
    print(f"\nFeature names:")
    for i, name in enumerate(model.feature_names_in_):
        print(f"  {i+1}. {name}")
else:
    print("\nFeature names: Not available")

# Check other attributes
print(f"\nOther model attributes:")
for attr in dir(model):
    if not attr.startswith('_') and 'feature' in attr.lower():
        try:
            value = getattr(model, attr)
            if not callable(value):
                print(f"  {attr}: {value}")
        except:
            pass

print("\n" + "="*50)
