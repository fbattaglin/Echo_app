from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient

app = FastAPI()

@app.get("/error")
async def error_route():
    try:
        raise ValueError("Something went wrong!")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Model failed to load: {str(e)}")

client = TestClient(app)
response = client.get("/error")
print(response.status_code)
print(response.text)
