import React, { useState, useEffect } from 'react';
import MobileCheckIn from './pages/MobileCheckIn';
import AdminDashboard from './pages/AdminDashboard';

function App() {
  const [path, setPath] = useState(window.location.pathname);

  useEffect(() => {
    const handleLocationChange = () => {
      setPath(window.location.pathname);
    };
    window.addEventListener('popstate', handleLocationChange);
    return () => window.removeEventListener('popstate', handleLocationChange);
  }, []);

  // Simple routing based on path
  if (path === '/admin') {
    return <AdminDashboard />;
  }

  return <MobileCheckIn />;
}

export default App;
