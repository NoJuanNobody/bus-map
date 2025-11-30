import { useState } from 'react';
import Map from './components/Map';
import './App.css';

function App() {
  return (
    <div className="app">
      <header className="header">
        <h1>🚌 Live Bus Tracker</h1>
        <p>Real-time bus tracking across the United States</p>
      </header>
      <main className="main">
        <Map />
      </main>
    </div>
  );
}

export default App;
