import React from 'react';
import './App.css';
import LeftPanel from './components/LeftPanel';
import RightPanel from './components/RightPanel';

function App() {
  return (
    <div className="app">
      <header className="app-header">
        <h1>Table Sorter</h1>
        <p>1 000 000 элементов</p>
      </header>
      <div className="app-container">
        <LeftPanel />
        <RightPanel />
      </div>
    </div>
  );
}

export default App;

