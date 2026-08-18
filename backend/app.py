import os
from dotenv import load_dotenv
from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager, create_access_token, jwt_required, get_jwt_identity
from models import db, User, WaterLog

# Load variables from .env
load_dotenv()

app = Flask(__name__)
# Explicitly allow cross-origin requests from any frontend (like Vercel)
CORS(app, resources={r"/*": {"origins": "*"}})

# Configuration
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///hydrotrek.sqlite3'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['JWT_SECRET_KEY'] = os.getenv('JWT_SECRET_KEY', 'fallback-dev-key') 

db.init_app(app)
jwt = JWTManager(app)

with app.app_context():
    db.create_all()

# --- AUTHENTICATION ROUTES ---

@app.route('/register', methods=['POST'])
def register():
    data = request.json
    username = data.get('username')
    password = data.get('password')
    
    if User.query.filter_by(username=username).first():
        return jsonify({"message": "Username already exists"}), 400
        
    new_user = User(username=username)
    new_user.set_password(password)
    db.session.add(new_user)
    db.session.commit()
    
    return jsonify({"message": "User created successfully!"}), 201

@app.route('/login', methods=['POST'])
def login():
    data = request.json
    user = User.query.filter_by(username=data.get('username')).first()
    
    if user and user.check_password(data.get('password')):
        access_token = create_access_token(identity=str(user.id))
        return jsonify(access_token=access_token), 200
        
    return jsonify({"message": "Invalid credentials"}), 401

# --- GAME ROUTES (PROTECTED) ---

@app.route('/hero_status', methods=['GET'])
@jwt_required()
def get_status():
    user_id = get_jwt_identity()
    hero = User.query.get(user_id)
    return jsonify({
        "name": hero.username,
        "total_water_ml": hero.total_water_ml,
        "level": hero.level,
        "aqua_coins": hero.aqua_coins,
        "inventory": hero.inventory.split(",") if hero.inventory else []
    })

@app.route('/log_water', methods=['POST'])
@jwt_required()
def log_water():
    user_id = get_jwt_identity()
    data = request.json
    amount = data.get('amount_ml', 0)
    
    hero = User.query.get(user_id)
    hero.total_water_ml += amount
    hero.level = (hero.total_water_ml // 2000) + 1
    
    coins_earned = (amount // 25)
    hero.aqua_coins += coins_earned
    
    log = WaterLog(user_id=hero.id, amount_ml=amount)
    db.session.add(log)
    db.session.commit()
    
    return jsonify({
        "message": f"Water logged! Earned {coins_earned} coins.", 
        "new_level": hero.level, 
        "total_water": hero.total_water_ml,
        "aqua_coins": hero.aqua_coins
    })

@app.route('/buy_item', methods=['POST'])
@jwt_required()
def buy_item():
    user_id = get_jwt_identity()
    data = request.json
    item_id = data.get('item_id')
    cost = data.get('cost')
    
    hero = User.query.get(user_id)
    if hero.aqua_coins >= cost:
        hero.aqua_coins -= cost
        if hero.inventory:
            hero.inventory += f",{item_id}"
        else:
            hero.inventory = item_id
        db.session.commit()
        return jsonify({"success": True, "aqua_coins": hero.aqua_coins, "inventory": hero.inventory.split(",")})
    
    return jsonify({"success": False, "message": "Not enough coins!"}), 400

@app.route('/stats', methods=['GET'])
@jwt_required()
def get_stats():
    user_id = get_jwt_identity()
    logs = WaterLog.query.filter_by(user_id=user_id).all()
    
    daily_totals = {}
    for log in logs:
        day = log.timestamp.strftime('%a')
        daily_totals[day] = daily_totals.get(day, 0) + log.amount_ml
        
    chart_data = [{"name": day, "ml": total} for day, total in daily_totals.items()]
    if not chart_data:
        chart_data = [{"name": "Today", "ml": 0}]
        
    return jsonify(chart_data)

if __name__ == '__main__':
    app.run(debug=True, port=5000)