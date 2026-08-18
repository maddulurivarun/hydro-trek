import { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, Tooltip, ResponsiveContainer } from 'recharts';
import "nes.css/css/nes.min.css";

const SHOP_ITEMS = [
  { id: 'parka', name: 'Boston Parka', cost: 50 },
  { id: 'husky', name: 'Husky Companion', cost: 120 }
];

function App() {
  // Auth States
  const [token, setToken] = useState(localStorage.getItem('token') || null);
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [authUsername, setAuthUsername] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');

  // Game States
  const [hero, setHero] = useState({ name: 'Explorer', total_water_ml: 0, level: 1, aqua_coins: 0, inventory: [] });
  const [bossHp, setBossHp] = useState(2000);
  const [actionLog, setActionLog] = useState("A wild Dehydration Slime appears!");
  const [chartData, setChartData] = useState([]);

  // --- AUTHENTICATION LOGIC ---

  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthError('');
    
    const endpoint = isLoginMode ? '/login' : '/register';
    
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: authUsername, password: authPassword })
      });
      
      const data = await response.json();
      
      if (response.ok) {
        if (isLoginMode) {
          localStorage.setItem('token', data.access_token);
          setToken(data.access_token);
        } else {
          setAuthError('Registration successful! Please log in.');
          setIsLoginMode(true);
        }
      } else {
        setAuthError(data.message || 'Authentication failed');
      }
    } catch (error) {
      setAuthError('Cannot connect to server');
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setHero({ name: 'Explorer', total_water_ml: 0, level: 1, aqua_coins: 0, inventory: [] });
  };

  // --- GAME LOGIC (Protected by Token) ---

  const fetchData = async () => {
    if (!token) return;
    try {
      const headers = { 'Authorization': `Bearer ${token}` };
      
      const heroRes = await fetch(`${import.meta.env.VITE_API_URL}/hero_status`, { headers });
      if (heroRes.ok) {
        const heroData = await heroRes.json();
        setHero(heroData);
        setBossHp(2000 - (heroData.total_water_ml % 2000));
      } else if (heroRes.status === 401) {
        logout(); // Token expired or invalid
      }

      const statsRes = await fetch(`${import.meta.env.VITE_API_URL}/stats`, { headers });
      if (statsRes.ok) {
        setChartData(await statsRes.json());
      }
    } catch (error) {
      console.error("Backend not running", error);
    }
  };

  useEffect(() => {
    if (token) fetchData();
  }, [token]);

  const playHitSound = () => {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    oscillator.type = 'square';
    oscillator.frequency.setValueAtTime(150, audioCtx.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(40, audioCtx.currentTime + 0.1);
    gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.1);
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    oscillator.start();
    oscillator.stop(audioCtx.currentTime + 0.1);
  };

  const drinkWater = async () => {
    playHitSound();
    setActionLog("You cast HYDRO SPLASH! Dealt 250 damage. Earned 10 Coins.");
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/log_water`, {
        method: 'POST',
        headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ amount_ml: 250 })
      });
      if (response.ok) {
        fetchData();
        setBossHp(prev => (prev - 250 <= 0 ? 2000 : prev - 250));
        if (bossHp - 250 <= 0) {
            setTimeout(() => setActionLog("Slime defeated! You leveled up!"), 1500);
        }
      }
    } catch (error) { console.error("Error logging water", error); }
  };

  const buyItem = async (item) => {
    if (hero.inventory.includes(item.id)) return;
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/buy_item`, {
        method: 'POST',
        headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ item_id: item.id, cost: item.cost })
      });
      if (response.ok) {
        setActionLog(`Successfully purchased ${item.name}!`);
        fetchData();
      } else {
        setActionLog("Not enough coins!");
      }
    } catch (error) { console.error("Error buying item", error); }
  };

  // --- RENDER VIEWS ---

  // VIEW 1: AUTHENTICATION SCREEN
  if (!token) {
    return (
      <div style={{ padding: '40px 20px', fontFamily: '"Press Start 2P", monospace', backgroundColor: '#212529', minHeight: '100vh', color: 'white', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
        <div className="nes-container is-dark with-title" style={{ width: '100%', maxWidth: '400px', padding: '2rem' }}>
          <p className="title" style={{ backgroundColor: '#212529', padding: '0 10px' }}>HydroTrek</p>
          
          <h2 style={{ textAlign: 'center', marginBottom: '30px', fontSize: '16px' }}>
            {isLoginMode ? 'LOGIN' : 'REGISTER'}
          </h2>

          {authError && <p style={{ color: '#e76e55', fontSize: '10px', textAlign: 'center' }}>{authError}</p>}

          <form onSubmit={handleAuth}>
            <div className="nes-field" style={{ marginBottom: '20px' }}>
              <label htmlFor="username" style={{ fontSize: '12px' }}>Username</label>
              <input type="text" id="username" className="nes-input is-dark" value={authUsername} onChange={(e) => setAuthUsername(e.target.value)} required />
            </div>

            <div className="nes-field" style={{ marginBottom: '30px' }}>
              <label htmlFor="password" style={{ fontSize: '12px' }}>Password</label>
              <input type="password" id="password" className="nes-input is-dark" value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} required />
            </div>

            <button type="submit" className="nes-btn is-primary" style={{ width: '100%', marginBottom: '15px' }}>
              {isLoginMode ? 'START ADVENTURE' : 'CREATE ACCOUNT'}
            </button>
          </form>

          <p style={{ textAlign: 'center', fontSize: '10px', marginTop: '20px', cursor: 'pointer', color: '#209cee' }} onClick={() => {setIsLoginMode(!isLoginMode); setAuthError('');}}>
            {isLoginMode ? "Need an account? Register" : "Have an account? Login"}
          </p>
        </div>
      </div>
    );
  }

  // VIEW 2: MAIN GAME SCREEN
  return (
    <div style={{ padding: '40px 20px', fontFamily: '"Press Start 2P", monospace', backgroundColor: '#212529', minHeight: '100vh', color: 'white', display: 'flex', justifyContent: 'center' }}>
      <div className="nes-container is-dark with-title" style={{ width: '100%', maxWidth: '600px', padding: '2.5rem 1.5rem' }}>
        <p className="title" style={{ backgroundColor: '#212529', padding: '0 10px' }}>HydroTrek: The Oasis</p>

        {/* HEADER */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px', borderBottom: '2px dashed #444', paddingBottom: '15px' }}>
            <div style={{ color: '#f7d51d', fontSize: '14px', display: 'flex', alignItems: 'center' }}>
                <i className="nes-icon coin is-small" style={{ marginRight: '10px' }}></i>
                Coins: {hero.aqua_coins}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                <div style={{ fontSize: '14px' }}>Lv.{hero.level}</div>
                <button onClick={logout} className="nes-btn is-error" style={{ fontSize: '10px', padding: '2px 8px' }}>LOGOUT</button>
            </div>
        </div>

        {/* BATTLE ARENA */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '30px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '40%' }}>
             <div style={{ display: 'flex', alignItems: 'flex-end', minHeight: '60px' }}>
                 <i className="nes-ash"></i>
                 {hero.inventory.includes('husky') && <i className="nes-logo" style={{ marginLeft: '15px' }}></i>}
             </div>
             <p style={{ fontSize: '12px', marginTop: '15px', textAlign: 'center' }}>{hero.name}</p>
          </div>

          <div style={{ fontSize: '12px', color: '#666', marginBottom: '25px' }}>VS</div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '40%' }}>
            <p style={{ fontSize: '10px', color: '#e76e55', marginBottom: '8px' }}>HP: {bossHp}/2000</p>
            <progress className="nes-progress is-error" value={bossHp} max="2000" style={{ height: '15px', marginBottom: '15px', width: '100%' }}></progress>
            <i className="nes-bulbasaur" style={{ filter: 'grayscale(100%) hue-rotate(90deg)' }}></i>
          </div>
        </div>

        {/* ACTION LOG */}
        <div className="nes-container is-rounded is-dark" style={{ marginBottom: '30px', padding: '15px', textAlign: 'center' }}>
          <p style={{ fontSize: '10px', margin: 0, lineHeight: '1.5' }}>{actionLog}</p>
        </div>

        {/* MAIN BUTTON */}
        <button type="button" className="nes-btn is-primary" onClick={drinkWater} style={{ width: '100%', marginBottom: '40px', padding: '15px' }}>
          DRINK 250ML (+10 Coins)
        </button>

        {/* ITEM SHOP */}
        <div className="nes-container is-dark with-title" style={{ marginBottom: '40px' }}>
            <p className="title" style={{ backgroundColor: '#212529', padding: '0 10px' }}>Item Shop</p>
            <ul className="nes-list is-disc" style={{ fontSize: '12px', paddingLeft: '20px', margin: 0 }}>
                {SHOP_ITEMS.map(item => {
                    const isOwned = hero.inventory?.includes(item.id);
                    return (
                        <li key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                            <div style={{ lineHeight: '1.8' }}>
                                {item.name}<br/>
                                <span style={{ color: '#f7d51d', fontSize: '10px' }}>{item.cost} Coins</span>
                            </div>
                            <button 
                                className={`nes-btn ${isOwned ? 'is-disabled' : 'is-warning'}`} 
                                style={{ fontSize: '10px', padding: '5px 10px' }}
                                onClick={() => buyItem(item)}
                                disabled={isOwned}
                            >
                                {isOwned ? 'OWNED' : 'BUY'}
                            </button>
                        </li>
                    )
                })}
            </ul>
        </div>

        {/* ANALYTICS DASHBOARD */}
        <div className="nes-container is-dark with-title" style={{ paddingBottom: '20px' }}>
          <p className="title" style={{ backgroundColor: '#212529', padding: '0 10px' }}>Hydration Logs</p>
          <div style={{ height: '180px', width: '100%', marginTop: '20px', paddingRight: '20px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <XAxis dataKey="name" stroke="#fff" tick={{fontSize: 10, fontFamily: '"Press Start 2P", monospace'}} />
                <Tooltip contentStyle={{backgroundColor: '#212529', border: '2px solid #fff', fontSize: '12px'}} cursor={{fill: 'transparent'}} />
                <Bar dataKey="ml" fill="#209cee" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>
    </div>
  );
}

export default App;