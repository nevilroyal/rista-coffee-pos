import pymysql
from app.core.settings import settings

try:
    conn = pymysql.connect(
        host=settings.db_host,
        port=settings.db_port,
        user=settings.db_user,
        password=settings.db_password,
        database=settings.db_name,
        autocommit=True
    )
    print('✓ MySQL connection successful!')
    cursor = conn.cursor()
    cursor.execute('SELECT COUNT(*) FROM transactions WHERE status = %s', ('completed',))
    count = cursor.fetchone()[0]
    print(f'✓ Completed transactions in DB: {count}')
    conn.close()
except Exception as e:
    print(f'✗ Connection failed: {e}')
