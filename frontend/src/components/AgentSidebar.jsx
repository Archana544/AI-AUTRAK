import React from 'react';
import '../css/AgentSidebar.css';

const AgentSidebar = ({ sections, activeSection, onSectionChange, agent }) => {
  return (
    <div className="agent-sidebar">

      <nav className="sidebar-nav">
        <div className="nav-section">
          <label className="nav-section-label">AGENT DETAILS</label>
          <div className="nav-items">
            {sections.map(section => (
              <button
                key={section.id}
                className={`nav-item ${activeSection === section.id ? 'active' : ''}`}
                onClick={() => onSectionChange(section.id)}
              >
                <div className="nav-item-content">
                  <span className="nav-icon">{section.icon}</span>
                  <span className="nav-text">{section.name}</span>
                </div>
                <div className="nav-indicator"></div>
              </button>
            ))}
          </div>
        </div>
      </nav>

    </div>
  );
};

export default AgentSidebar;