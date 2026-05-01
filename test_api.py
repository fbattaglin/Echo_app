from fastapi.testclient import TestClient
from api.app import create_app

app = create_app()
client = TestClient(app)
try:
    response = client.get("/api/speakers")
    print("STATUS:", response.status_code)
    print("BODY:", response.text)
except Exception as e:
    import traceback
    traceback.print_exc()
