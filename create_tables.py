from app import app
from stone.models import db, AdExpense
with app.app_context():
    db.create_all()
    print("Tables created")
