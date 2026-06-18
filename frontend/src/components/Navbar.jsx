import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="navbar">
      <div className="container navbar-inner">
        <Link to="/dashboard" className="nav-logo">
          <div className="nav-logo-icon">📡</div>
          <span className="nav-logo-text">WeMeet</span>
        </Link>
        {user && (
          <div className="nav-user">
            <div className="nav-avatar">{user.username?.[0]?.toUpperCase()}</div>
            <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>{user.username}</span>
            <button className="btn btn-ghost btn-sm" onClick={handleLogout} id="logout-btn">
              Sign Out
            </button>
          </div>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
