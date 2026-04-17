from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
import joblib
import os
import pandas as pd
import numpy as np
import httpx
import psycopg2
import sqlite3
import json
from pydantic import BaseModel
from typing import List, Optional, Dict
from datetime import datetime

# AI Configuration (OpenRouter)
OPENROUTER_API_KEY = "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"
OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"

# Database Configuration
DB_TYPE = "postgresql"
DB_CONFIG = {
    "dbname": "postgres",
    "user": "postgres",
    "password": "123456",
    "host": "localhost",
    "port": "5432"
}

def get_db_connection():
    global DB_TYPE
    try:
        if DB_TYPE == "postgresql":
            return psycopg2.connect(**DB_CONFIG)
    except:
        DB_TYPE = "sqlite"
    
    return sqlite3.connect("fraud_history.db")

def init_db():
    conn = get_db_connection()
    cur = conn.cursor()
    if DB_TYPE == "postgresql":
        cur.execute("""
            CREATE TABLE IF NOT EXISTS fraud_history (
                id SERIAL PRIMARY KEY,
                timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                time_val FLOAT,
                amount FLOAT,
                v_features JSONB,
                prediction INTEGER,
                probability FLOAT,
                verdict TEXT
            )
        """)
    else:
        cur.execute("""
            CREATE TABLE IF NOT EXISTS fraud_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                time_val FLOAT,
                amount FLOAT,
                v_features TEXT,
                prediction INTEGER,
                probability FLOAT,
                verdict TEXT
            )
        """)
    conn.commit()
    cur.close()
    conn.close()

# Initialize DB on startup
init_db()

# Load the trained model and scaler
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
model = joblib.load(os.path.join(BASE_DIR, "random_forest_model_patched.pkl"))
scaler = joblib.load(os.path.join(BASE_DIR, "scaler.pkl"))

app = FastAPI()

app.mount("/static", StaticFiles(directory=os.path.join(BASE_DIR, "static")), name="static")

@app.get("/")
def read_root():
    return FileResponse(os.path.join(BASE_DIR, "static/index.html"))

# Define the input data model with all features
class Transaction(BaseModel):
    Time: float
    V1: float
    V2: float
    V3: float
    V4: float
    V5: float
    V6: float
    V7: float
    V8: float
    V9: float
    V10: float
    V11: float
    V12: float
    V13: float
    V14: float
    V15: float
    V16: float
    V17: float
    V18: float
    V19: float
    V20: float
    V21: float
    V22: float
    V23: float
    V24: float
    V25: float
    V26: float
    V27: float
    V28: float
    Amount: float

class ChatMessage(BaseModel):
    message: str
    history: Optional[List[dict]] = []
    context: Optional[dict] = None

class AnalysisRequest(BaseModel):
    data: dict
    prediction: int
    probability: float
    history: Optional[List[dict]] = None

@app.get("/history/")
def get_history():
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        cur.execute("SELECT id, timestamp, amount, verdict, probability FROM fraud_history ORDER BY timestamp DESC LIMIT 50")
        rows = cur.fetchall()
        history = []
        for r in rows:
            ts = r[1]
            if isinstance(ts, str): ts = datetime.strptime(ts, "%Y-%m-%d %H:%M:%S")
            history.append({
                "id": r[0],
                "timestamp": ts.strftime("%Y-%m-%d %H:%M:%S"),
                "amount": r[2],
                "verdict": r[3],
                "probability": r[4]
            })
        cur.close()
        conn.close()
        return history
    except Exception as e:
        import traceback
        print(traceback.format_exc())
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/history/{item_id}")
def get_history_item(item_id: int):
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        cur.execute("SELECT time_val, amount, v_features, prediction, probability, verdict FROM fraud_history WHERE id = %s" if DB_TYPE == "postgresql" else "SELECT time_val, amount, v_features, prediction, probability, verdict FROM fraud_history WHERE id = ?", (item_id,))
        r = cur.fetchone()
        cur.close()
        conn.close()
        if not r: raise HTTPException(status_code=404, detail="Not found")
        v_data = json.loads(r[2]) if isinstance(r[2], str) else r[2]
        return {
            "Time": r[0], "Amount": r[1], "V": v_data, 
            "prediction": r[3], "probability": r[4], "verdict": r[5]
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Helper for DB-driven historical learning
def get_extended_history_context():
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        # Query 1: Recent history for pattern matching
        cur.execute("SELECT amount, verdict, probability, timestamp FROM fraud_history ORDER BY timestamp DESC LIMIT 20")
        rows = cur.fetchall()
        
        # Query 2: Statistical baseline
        cur.execute("SELECT AVG(amount), COUNT(*) FROM fraud_history WHERE verdict = 'An toàn'")
        safe_stats = cur.fetchone()
        
        cur.execute("SELECT COUNT(*) FROM fraud_history WHERE verdict = 'Gian lận'")
        fraud_count = cur.fetchone()[0]
        
        cur.close()
        conn.close()
        
        avg_safe_amount = safe_stats[0] if safe_stats[0] else 0
        total_safe = safe_stats[1] if safe_stats[1] else 0
        
        context = f"TỔNG QUAN HỆ THỐNG (Database):\n"
        context += f"- Tổng giao dịch an toàn ghi nhận: {total_safe}\n"
        context += f"- Số tiền trung bình an toàn: {avg_safe_amount:.2f}$\n"
        context += f"- Tổng số vụ gian lận đã chặn: {fraud_count}\n\n"
        context += "GIAO DỊCH GẦN ĐÂY:\n"
        for r in rows[:10]:
            context += f"- {r[3]}: {r[0]}$, Kết quả: {r[1]} ({r[2]*100:.1f}%)\n"
            
        return context
    except Exception as e:
        return f"Không thể truy cập database context: {str(e)}"

# Helper for AI requests
async def call_ai(prompt: str, system_msg: str):
    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
        "X-Title": "Fraud Guard Pro"
    }
    payload = {
        "model": "google/gemini-2.0-flash-001",
        "messages": [
            {"role": "system", "content": system_msg},
            {"role": "user", "content": prompt}
        ]
    }
    async with httpx.AsyncClient() as client:
        try:
            response = await client.post(OPENROUTER_URL, headers=headers, json=payload, timeout=45.0)
            if response.status_code != 200:
                return f"Lỗi AI ({response.status_code}): {response.text}"
            return response.json()['choices'][0]['message']['content']
        except Exception as e:
            return f"Kết nối AI thất bại: {str(e)}"

@app.post("/chat/")
async def chat(msg: ChatMessage):
    context_str = ""
    system_msg = f"""
    Bạn là chuyên gia bảo mật tài chính cấp cao của hệ thống Fraud Guard Pro. 
    Dữ liệu bạn đang phân tích dựa trên bộ dữ liệu giao dịch thẻ tín dụng của Châu Âu với các đặc trưng PCA (V1-V28).
    Hãy trả lời ngắn gọn, chuyên nghiệp, tập trung vào khía cạnh an ninh tài chính bằng tiếng Việt.
    {context_str}
    """
    response = await call_ai(msg.message, system_msg)
    return {"response": response}

@app.post("/analyze/")
async def analyze_result(req: AnalysisRequest):
    status = "An Toàn" if req.prediction == 0 else "Gian lận"
    
    # Lấy ngữ cảnh trực tiếp từ Database (V18 Learning)
    db_context = get_extended_history_context()
    
    prompt = f"""
    BÁO CÁO PHÂN TÍCH FORENSIC TÀI CHÍNH CHUYÊN SÂU (v18)
    --------------------------------------------------
    
    THÔNG TIN GIAO DỊCH HIỆN TẠI:
    - Trạng thái: {status}
    - Độ tin cậy hệ thống: {req.probability * 100:.2f}%
    - Dữ liệu chi tiết: {json.dumps(req.data, indent=2)}
    
    NGỮ CẢNH HỆ THỐNG (Học từ Database):
    {db_context}
    
    YÊU CẦU PHÂN TÍCH CHI TIẾT (KHÔNG TÓM TẮT):
    1. Đánh giá kỹ thuật các biến PCA: Hãy phân tích các biến V1-V28 có giá trị cực đoan (đặc biệt là V14, V17, V12, V10, V4). Giải thích tại sao các giá trị này lại là dấu hiệu của hành vi gian lận hoặc an toàn trong ngữ cảnh này.
    2. Phân tích độ lệch chuẩn: So sánh số tiền {req.data.get('Amount', 0)}$ với mức trung bình an toàn trong database. Đây là một sự sai lệch bao nhiêu lần?
    3. Đối soát lịch sử: Dựa trên 10 giao dịch gần đây trong database, giao dịch này có khớp với một "mẫu hình" (pattern) lặp lại nào không?
    4. Kết luận chuyên gia: Đưa ra một văn bản phân tích dài, logic, mang tính chuyên môn cao cấp. Tuyệt đối không trả lời ngắn gọn hay dùng các gạch đầu dòng hời hợt. Hãy giải thích như một chuyên gia đang trình bày trước hội đồng quản trị ngân hàng.
    5. Sử dụng thuật ngữ chuyên môn: PCA, Latent features, Anomaly Detection, Standard Deviation.
    """
    
    system_msg = "Bạn là Giám đốc Phân tích Rủi ro (CRO) của Fraud Guard Pro. Bạn nổi tiếng với khả năng phân tích dữ liệu database cực kỳ chi tiết, khoa học và không bao giờ tóm tắt quá mức."
    response = await call_ai(prompt, system_msg)
    return {"analysis": response}

@app.post("/predict/")
def predict(transaction: Transaction):
    try:
        # Convert the incoming data to a DataFrame
        data = pd.DataFrame([transaction.model_dump()])
        
        # Preprocess the data
        scaled_data = scaler.transform(data)
        
        # Make a prediction
        prediction = model.predict(scaled_data)
        prediction_proba = model.predict_proba(scaled_data)
        
        # Extremely robust normalization
        # Some custom models return raw sums or negative values in certain versions
        probs = np.abs(prediction_proba[0])
        total_p = np.sum(probs)
        
        if total_p > 0:
            normalized_probs = probs / total_p
        else:
            # Fallback if sum is zero
            normalized_probs = [0.5, 0.5] if len(probs) >= 2 else [1.0]

        # Ensure we are picking the correct index for Fraud (Class 1)
        # and clipping to [0, 1] for safety
        fraud_prob = np.clip(normalized_probs[1], 0.0, 1.0) if len(normalized_probs) > 1 else 0.0
        
        # Return the prediction and the strictly normalized probability
        # V18 improvement: Direct probability usage for higher accuracy
        result = {
            "fraud_prediction": int(prediction[0]), 
            "probability": round(float(fraud_prob), 4) # 4 decimal places for internal precision
        }

        # Save to DB
        try:
            verdict = "An toàn"
            if fraud_prob >= 0.75: verdict = "Gian lận"
            elif fraud_prob >= 0.35: verdict = "Nghi ngờ"

            v_dict = {f"V{i}": transaction.model_dump()[f"V{i}"] for i in range(1, 29)}
            
            conn = get_db_connection()
            cur = conn.cursor()
            query = """
                INSERT INTO fraud_history (time_val, amount, v_features, prediction, probability, verdict)
                VALUES (%s, %s, %s, %s, %s, %s)
            """ if DB_TYPE == "postgresql" else """
                INSERT INTO fraud_history (time_val, amount, v_features, prediction, probability, verdict)
                VALUES (?, ?, ?, ?, ?, ?)
            """
            cur.execute(query, (transaction.Time, transaction.Amount, json.dumps(v_dict), int(prediction[0]), float(fraud_prob), verdict))
            conn.commit()
            cur.close()
            conn.close()
        except Exception as db_e:
            print(f"Database logging failed: {db_e}")

        return result
    except Exception as e:
        import traceback
        print(traceback.format_exc())
        raise HTTPException(status_code=400, detail=str(e))

# Run the FastAPI application
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
