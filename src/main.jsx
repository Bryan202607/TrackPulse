import React from 'react'
import { createRoot } from 'react-dom/client'
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import './styles.css'
import './lib/settings'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(<App />)
