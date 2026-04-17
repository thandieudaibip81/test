import sqlite3
import psycopg2
import json
import os

# Database Configurations
SQLITE_DB = r"g:\antigrav\1\fraud_history.db"
POSTGRES_CONFIG = {
    "dbname": "postgres",
    "user": "postgres",
    "password": "123456",
    "host": "localhost",
    "port": "5432"
}

def migrate():
    if not os.path.exists(SQLITE_DB):
        print("SQLite database not found. Skipping migration.")
        return

    try:
        # Connect to SQLite
        sqlite_conn = sqlite3.connect(SQLITE_DB)
        sqlite_cur = sqlite_conn.cursor()
        
        # Connect to PostgreSQL
        pg_conn = psycopg2.connect(**POSTGRES_CONFIG)
        pg_cur = pg_conn.cursor()
        
        # Ensure PostgreSQL table exists
        pg_cur.execute("""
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
        pg_conn.commit()

        # Fetch data from SQLite
        sqlite_cur.execute("SELECT timestamp, time_val, amount, v_features, prediction, probability, verdict FROM fraud_history")
        rows = sqlite_cur.fetchall()
        
        print(f"Migrating {len(rows)} records...")
        
        for row in rows:
            ts, time_val, amt, v_feat, pred, prob, verdict = row
            # Convert v_features string to dict if needed
            v_data = json.loads(v_feat) if isinstance(v_feat, str) else v_feat
            
            pg_cur.execute("""
                INSERT INTO fraud_history (timestamp, time_val, amount, v_features, prediction, probability, verdict)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
            """, (ts, time_val, amt, json.dumps(v_data), pred, prob, verdict))
        
        pg_conn.commit()
        print("Migration successful.")
        
        sqlite_cur.close()
        sqlite_conn.close()
        pg_cur.close()
        pg_conn.close()
        
    except Exception as e:
        print(f"Migration error: {e}")

if __name__ == "__main__":
    migrate()
