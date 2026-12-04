import sys
sys.path.insert(0, './app')
from api.v1.routes import forecast_6m
import inspect

source = inspect.getsource(forecast_6m)
if 'NEW_CODE' in source:
    print("✓ Code contains NEW_CODE marker - file is loaded correctly")
    print("Finding NEW_CODE line...")
    for i, line in enumerate(source.split('\n')):
        if 'NEW_CODE' in line:
            print(f"Line {i}: {line}")
else:
    print("✗ Code does NOT contain NEW_CODE marker - old code is being used")
    print("Printing first 300 chars of source:")
    print(source[:300])
